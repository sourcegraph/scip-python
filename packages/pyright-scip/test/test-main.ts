import { main, indexAction } from '../src/main-impl';
import { TestRunner, ValidationResults } from '../src/test-runner';
import { scip } from '../src/scip';
import { Input } from '../src/lsif-typescript/Input';
import { formatSnapshot, writeSnapshot, diffSnapshot } from '../src/lib';
import { SnapshotOptions } from '../src/MainCommand';
import { join } from 'path';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import * as assert from 'assert';
import { spawnSync } from 'child_process';
import { Indexer } from '../src/indexer';
import { TreeVisitor } from '../src/treeVisitor';
import { setGlobalAssertionFlags, setGlobalContext, checkSometimesAssertions, SeenCondition } from '../src/assertions';
import { normalizePathCase, isFileSystemCaseSensitive } from 'pyright-internal/common/pathUtils';
import { PyrightFileSystem } from 'pyright-internal/pyrightFileSystem';
import { createFromRealFileSystem } from 'pyright-internal/common/realFileSystem';
// Import Python CLI tests
import { pythonCLITests } from './python-cli-test';

function createTempDirectory(outputDirectory: string, testName: string): string {
    const tempPrefix = path.join(path.dirname(outputDirectory), `.tmp-${testName}-`);
    return fs.mkdtempSync(tempPrefix);
}

function replaceFolder(tempDir: string, finalDir: string): void {
    fs.rmSync(finalDir, { recursive: true, force: true });
    fs.renameSync(tempDir, finalDir);
}

function cleanupTempDirectory(tempDir: string): void {
    try {
        fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (error) {
        console.warn(`Warning: Failed to cleanup temp directory ${tempDir}: ${error}`);
    }
}

function validateOutputExists(outputDirectory: string, testName: string) {
    const testOutputPath = path.join(outputDirectory, testName);
    if (!fs.existsSync(testOutputPath)) {
        return {
            testName,
            type: 'missing-output' as const,
            message: `Expected output folder does not exist`,
        };
    }

    return null;
}

function validateSymbolInformation(scipIndex: scip.Index, testName: string) {
    const externalSymbols = new Set(scipIndex.external_symbols.map((symbol) => symbol.symbol));
    const missing = new Set<string>();

    for (const document of scipIndex.documents) {
        const documentSymbols = new Set(document.symbols.map((symbol) => symbol.symbol));
        for (const occurrence of document.occurrences) {
            const isEnclosingDefinition =
                (occurrence.symbol_roles & scip.SymbolRole.Definition) > 0 && occurrence.enclosing_range.length > 0;
            const isStdlib = occurrence.symbol.startsWith('scip-python python python-stdlib ');
            if (
                (isEnclosingDefinition && !documentSymbols.has(occurrence.symbol)) ||
                (isStdlib && !externalSymbols.has(occurrence.symbol))
            ) {
                missing.add(occurrence.symbol);
            }
        }
    }

    if (missing.size > 0) {
        return {
            testName,
            type: 'missing-symbol-information' as const,
            message: `Missing SymbolInformation for: ${Array.from(missing).join(', ')}`,
        };
    }

    return null;
}

function processSingleTest(
    testName: string,
    inputDirectory: string,
    outputDirectory: string,
    options: { mode: 'check' | 'update'; quiet: boolean } & Partial<SnapshotOptions>
): ValidationResults {
    const results: ValidationResults = {
        passed: [],
        failed: [],
        skipped: [],
    };

    const projectRoot = join(inputDirectory, testName);
    if (!fs.lstatSync(projectRoot).isDirectory()) {
        results.failed.push({
            testName,
            type: 'missing-output',
            message: `Test directory does not exist: ${testName}`,
        });
        return results;
    }

    let omittedFiles: string[];
    try {
        omittedFiles = indexAction({
            projectName: options.projectName ?? '',
            projectVersion: options.projectVersion ?? '',
            projectNamespace: options.projectNamespace,
            environment: options.environment ? path.resolve(options.environment) : undefined,
            dev: options.dev ?? false,
            output: path.join(projectRoot, options.output ?? 'index.scip'),
            cwd: projectRoot,
            targetOnly: options.targetOnly,
            infer: { projectVersionFromCommit: false },
            quiet: options.quiet,
            showProgressRateLimit: undefined,
        });
    } catch (error) {
        results.failed.push({
            testName,
            type: 'caught-exception',
            message: `Indexing failed: ${error}`,
        });
        return results;
    }

    if (omittedFiles.length > 0) {
        results.failed.push({
            testName,
            type: 'caught-exception',
            message: `Files omitted from the index: ${omittedFiles.join(', ')}`,
        });
        return results;
    }

    // Read and validate generated SCIP index
    const scipIndexPath = path.join(projectRoot, options.output ?? 'index.scip');
    let scipIndex: scip.Index;

    try {
        scipIndex = scip.Index.deserializeBinary(fs.readFileSync(scipIndexPath));
    } catch (error) {
        results.failed.push({
            testName,
            type: 'caught-exception',
            message: `Failed to read generated SCIP index: ${error}`,
        });
        return results;
    }

    if (scipIndex.documents.length === 0) {
        results.failed.push({
            testName,
            type: 'empty-scip-index',
            message: 'SCIP index has 0 documents',
        });
        return results;
    }

    const symbolInformationFailure = validateSymbolInformation(scipIndex, testName);
    if (symbolInformationFailure) {
        results.failed.push(symbolInformationFailure);
        return results;
    }

    if (options.mode === 'check') {
        const testOutputPath = path.join(outputDirectory, testName);
        if (!fs.existsSync(testOutputPath)) {
            results.failed.push({
                testName,
                type: 'missing-output' as const,
                message: `Expected output folder does not exist`,
            });
            return results;
        }
    }

    let tempDir: string | undefined;

    try {
        if (options.mode !== 'check') {
            const testOutputDir = path.resolve(outputDirectory, testName);
            tempDir = createTempDirectory(testOutputDir, testName);
        }

        for (const doc of scipIndex.documents) {
            // FIXME: We should update the SCIP index generation to not generate
            // relative paths starting with '..'
            if (doc.relative_path.startsWith('..')) {
                continue;
            }

            const inputPath = path.join(projectRoot, doc.relative_path);
            const input = Input.fromFile(inputPath);
            const obtained = formatSnapshot(input, doc, scipIndex.external_symbols);
            const relativeToInputDirectory = path.relative(projectRoot, inputPath);
            const outputPath = path.resolve(outputDirectory, testName, relativeToInputDirectory);

            if (options.mode === 'check') {
                const diffResult = diffSnapshot(outputPath, obtained);
                if (diffResult === 'different') {
                    results.failed.push({
                        testName,
                        type: 'content-mismatch',
                        message: `Snapshot content mismatch for ${outputPath}`,
                    });
                }
            } else {
                const tempOutputPath = path.join(tempDir!, relativeToInputDirectory);
                writeSnapshot(tempOutputPath, obtained);
            }
        }

        if (options.mode !== 'check' && tempDir) {
            const testOutputDir = path.resolve(outputDirectory, testName);
            replaceFolder(tempDir, testOutputDir);
            tempDir = undefined; // Mark as consumed to prevent cleanup
        }
    } catch (error) {
        results.failed.push({
            testName,
            type: 'caught-exception',
            message: `Error processing snapshots: ${error}`,
        });
    } finally {
        if (tempDir) {
            cleanupTempDirectory(tempDir);
        }
    }

    if (results.failed.length === 0) {
        results.passed.push(testName);
    }

    return results;
}

function testPyprojectParsing() {
    const testCases = [
        {
            expected: { name: undefined, version: undefined },
            tomlContents: [
                ``,
                `[project]`,
                `[tool.poetry]`,
                `[tool]
poetry = {}`,
                `[tool.poetry]
name = false
version = {}`,
            ],
        },
        {
            expected: { name: 'abc', version: undefined },
            tomlContents: [
                `[project]
name = "abc"`,
                `[tool.poetry]
name = "abc"`,
                `[tool]
poetry = { name = "abc" }`,
                `[project]
name = "abc"
[tool.poetry]
name = "ignored"`,
            ],
        },
        {
            expected: { name: undefined, version: '16.05' },
            tomlContents: [
                `[project]
version = "16.05"`,
                `[tool.poetry]
version = "16.05"`,
                `[tool]
poetry = { version = "16.05" }`,
                `[project]
version = "16.05"
[tool.poetry]
version = "ignored"`,
            ],
        },
        {
            expected: { name: 'abc', version: '16.05' },
            tomlContents: [
                `[project]
name = "abc"
version = "16.05"`,
                `[tool.poetry]
name = "abc"
version = "16.05"`,
                `[project]
name = "abc"
[tool.poetry]
version = "16.05"`,
                `[project]
version = "16.05"
[tool.poetry]
name = "abc"`,
                `[project]
[tool.poetry]
name = "abc"
version = "16.05"`,
            ],
        },
    ];

    for (const testCase of testCases) {
        for (const content of testCase.tomlContents) {
            const got = Indexer.inferProjectInfo(false, () => content);
            const want = testCase.expected;
            if (got.name !== want.name) {
                throw `name mismatch (got: ${got.name}, expected: ${want.name}) for ${content}`;
            }
            if (got.version !== want.version) {
                throw `version mismatch (got: ${got.version}, expected: ${want.version}) for ${content}`;
            }
        }
    }
}

function testAnnotatedVariables(): void {
    // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
    const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-annotations-')));
    const source = `initialized: int = 1
uninitialized: int
print(initialized, uninitialized)
class Base:
    field: int = 2
    pending: int
    def method(self):
        method_local: int = 3
        return method_local
class Child(Base):
    pass
def function():
    function_local: int = 4
    return function_local
obj = Child()
obj.method()
module_assigned = 5
module_assigned: int
def assigned_first():
    local_assigned = 6
    local_assigned: int
    return local_assigned
class AssignedFirst:
    class_assigned = 7
    class_assigned: int
`;
    try {
        fs.writeFileSync(path.join(projectRoot, 'main.py'), source);
        indexAction({
            projectName: 'annotations',
            projectVersion: '1.0',
            cwd: projectRoot,
            output: 'index.scip',
            environment: path.resolve('snapshots/testEnv.json'),
            infer: { projectVersionFromCommit: false },
            quiet: true,
            dev: false,
            showProgressRateLimit: undefined,
        });
        const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
        const document = index.documents.find((doc) => doc.relative_path === 'main.py')!;
        for (const [line, expected] of [
            [0, 'main/initialized.'],
            [1, 'main/uninitialized.'],
            [4, 'main/Base#field.'],
            [5, 'main/Base#pending.'],
            [7, 'local '],
            [12, 'local '],
            [16, 'main/module_assigned.'],
            [19, 'local '],
            [23, 'main/AssignedFirst#class_assigned.'],
        ] as const) {
            const definition = document.occurrences.find(
                (occurrence) =>
                    occurrence.range[0] === line &&
                    occurrence.range.length === 3 &&
                    occurrence.range[2] > occurrence.range[1] &&
                    (occurrence.symbol_roles & scip.SymbolRole.Definition) !== 0
            )!;
            assert.ok(definition, `Missing definition on line ${line}`);
            assert.ok(
                expected === 'local ' ? definition.symbol.startsWith(expected) : definition.symbol.endsWith(expected),
                definition.symbol
            );
            const information = document.symbols.filter((symbol) => symbol.symbol === definition.symbol);
            assert.strictEqual(information.length, 1, `Expected one information record for ${definition.symbol}`);
            assert.ok(information[0].documentation.length > 0);
            if ([0, 1, 7, 12].includes(line)) {
                assert.ok(
                    document.occurrences.some(
                        (occurrence) =>
                            occurrence.symbol === definition.symbol &&
                            occurrence.symbol_roles === scip.SymbolRole.ReadAccess
                    )
                );
            }
        }
        assert.ok(
            document.occurrences.some(
                (occurrence) => occurrence.range[0] === 15 && occurrence.symbol.endsWith('main/Base#method().')
            )
        );
        assert.ok(!document.occurrences.some((occurrence) => occurrence.symbol.endsWith('main/Child#method().')));
        for (const symbol of document.symbols.filter((symbol) => symbol.symbol.startsWith('local '))) {
            assert.ok(
                document.occurrences.some((occurrence) => occurrence.symbol === symbol.symbol),
                `Orphan local information: ${symbol.symbol}`
            );
        }
    } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    }
}

function testImportRoles(): void {
    // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
    const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-import-roles-')));
    try {
        fs.writeFileSync(path.join(projectRoot, 'local.py'), 'def value():\n    return 1\n');
        fs.writeFileSync(
            path.join(projectRoot, 'main.py'),
            [
                'import local as renamed',
                'from local import value as aliased',
                'import math',
                'from math import sqrt',
                'import nonexistent_module',
                'from nonexistent_module import missing',
                'renamed.value(); aliased(); math.sqrt(1); sqrt(1)',
            ].join('\n')
        );
        indexAction({
            projectName: 'import-roles',
            projectVersion: '1.0',
            cwd: projectRoot,
            output: 'index.scip',
            environment: path.resolve('snapshots/testEnv.json'),
            infer: { projectVersionFromCommit: false },
            quiet: true,
            dev: false,
            showProgressRateLimit: undefined,
        });
        const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
        const document = index.documents.find((doc) => doc.relative_path === 'main.py')!;
        const expectedCounts = [1, 2, 1, 2, 1, 2, 0];
        for (let line = 0; line < expectedCounts.length; line++) {
            const imports = document.occurrences.filter(
                (occurrence) => occurrence.range[0] === line && (occurrence.symbol_roles & scip.SymbolRole.Import) !== 0
            );
            assert.strictEqual(imports.length, expectedCounts[line], `Import roles on line ${line + 1}`);
            assert.ok(imports.every((occurrence) => (occurrence.symbol_roles & scip.SymbolRole.ReadAccess) !== 0));
        }
        assert.ok(document.occurrences.some((occurrence) => occurrence.range[0] === 6));
    } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    }
}

function testExternalDocumentation(): void {
    // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
    const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-external-docs-')));
    try {
        fs.writeFileSync(path.join(projectRoot, 'requests.py'), 'value = 1\n');
        for (const imports of [
            'import numbers\nfrom numbers import Real',
            'from numbers import Real\nimport numbers',
        ]) {
            fs.writeFileSync(
                path.join(projectRoot, 'main.py'),
                `${imports}\nimport requests\ndef use(x: Real):\n    return x\n`
            );
            indexAction({
                projectName: 'external-docs',
                projectVersion: '1.0',
                cwd: projectRoot,
                output: 'index.scip',
                environment: path.resolve('snapshots/testEnv.json'),
                infer: { projectVersionFromCommit: false },
                quiet: true,
                dev: false,
                showProgressRateLimit: undefined,
            });
            const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
            const moduleInfo = index.external_symbols.find((symbol) => symbol.symbol.endsWith(' numbers/__init__:'));
            assert.ok(moduleInfo && moduleInfo.documentation.length > 0, `Missing module documentation: ${imports}`);
            assert.ok(
                !index.external_symbols.some(
                    (symbol) => symbol.symbol === 'scip-python python external-docs 1.0 requests/__init__:'
                ),
                'A local module shadowing an installed package is not external'
            );
        }
    } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    }
}

function testPyprojectLineEndings(): void {
    const fixture = path.resolve('snapshots/input/pyproject_1');
    for (const newline of ['\n', '\r\n']) {
        // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
        const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-toml-')));
        try {
            fs.mkdirSync(path.join(projectRoot, 'lib'));
            for (const file of ['main.py', 'lib/helpers.py']) {
                fs.copyFileSync(path.join(fixture, file), path.join(projectRoot, file));
            }
            const content =
                '# metadata\n' +
                fs
                    .readFileSync(path.join(fixture, 'pyproject.toml'), 'utf8')
                    .replace('name = "abc"', 'name = "abc" # inline');
            fs.writeFileSync(path.join(projectRoot, 'pyproject.toml'), content.replace(/\r?\n/g, newline));
            indexAction({
                projectName: '',
                projectVersion: '',
                cwd: projectRoot,
                output: 'index.scip',
                environment: path.resolve('snapshots/testEnv.json'),
                infer: { projectVersionFromCommit: false },
                quiet: true,
                dev: false,
                showProgressRateLimit: undefined,
            });
            const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
            const main = index.documents.find((document) => document.relative_path === 'main.py');
            assert.ok(main, 'tool.scip must take precedence over the tool.pyright exclusion');
            assert.strictEqual(
                main!.occurrences.filter(
                    (occurrence) => occurrence.symbol === 'scip-python python abc 16.05 helpers/value().'
                ).length,
                2
            );
        } finally {
            fs.rmSync(projectRoot, { recursive: true, force: true });
        }
    }
}

function testSourceSearchPaths(): void {
    for (const testCase of [
        { config: undefined, expected: 'src_handler' },
        { config: {}, expected: 'src_handler' },
        { config: { extraPaths: ['custom'] }, expected: 'custom_handler' },
        { config: { executionEnvironments: [{ root: '.', extraPaths: ['custom'] }] }, expected: 'custom_handler' },
        { config: { extraPaths: [] }, expected: undefined },
        { config: undefined, srcIsPackage: true, expected: undefined },
    ]) {
        // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
        const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-search-paths-')));
        try {
            for (const sourceRoot of ['src', 'custom']) {
                const packageRoot = path.join(projectRoot, sourceRoot, 'demo');
                fs.mkdirSync(packageRoot, { recursive: true });
                fs.writeFileSync(path.join(packageRoot, '__init__.py'), '');
                fs.writeFileSync(path.join(packageRoot, 'core.py'), `def ${sourceRoot}_handler():\n    return 1\n`);
            }
            if (testCase.srcIsPackage) {
                fs.writeFileSync(path.join(projectRoot, 'src', '__init__.py'), '');
            }
            if (testCase.config) {
                fs.writeFileSync(path.join(projectRoot, 'pyrightconfig.json'), JSON.stringify(testCase.config));
            }
            fs.writeFileSync(
                path.join(projectRoot, 'consumer.py'),
                'from demo.core import src_handler, custom_handler\nsrc_handler()\ncustom_handler()\n'
            );
            indexAction({
                projectName: 'search-paths',
                projectVersion: '1.0',
                cwd: projectRoot,
                output: 'index.scip',
                environment: path.resolve('snapshots/testEnv.json'),
                infer: { projectVersionFromCommit: false },
                quiet: true,
                dev: false,
                showProgressRateLimit: undefined,
            });
            const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
            const consumer = index.documents.find((doc) => doc.relative_path === 'consumer.py')!;
            for (const name of ['src_handler', 'custom_handler']) {
                const references = consumer.occurrences.filter((occurrence) =>
                    occurrence.symbol.endsWith(`/${name}().`)
                );
                assert.strictEqual(references.length, name === testCase.expected ? 2 : 0, JSON.stringify(testCase));
                if (references.length > 0) {
                    assert.ok(
                        index.documents.some((doc) =>
                            doc.occurrences.some(
                                (occurrence) =>
                                    occurrence.symbol === references[0].symbol &&
                                    (occurrence.symbol_roles & scip.SymbolRole.Definition) !== 0
                            )
                        )
                    );
                }
            }
        } finally {
            fs.rmSync(projectRoot, { recursive: true, force: true });
        }
    }
}

function testMissingProjectVersion(): void {
    // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
    const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-missing-version-')));
    try {
        fs.writeFileSync(path.join(projectRoot, 'main.py'), 'value = 1\n');
        fs.writeFileSync(
            path.join(projectRoot, 'pyproject.toml'),
            '[project]\nname = "version-test"\ndynamic = ["version"]\n'
        );
        const args = [
            path.resolve('index.js'),
            'index',
            '--cwd',
            projectRoot,
            '--environment',
            path.resolve('snapshots/testEnv.json'),
        ];
        const missing = spawnSync(process.execPath, args, { encoding: 'utf8' });
        assert.strictEqual(missing.status, 1, missing.stderr);
        assert.ok(missing.stderr.includes('Pass one explicitly with --project-version.'), missing.stderr);
        assert.ok(!missing.stderr.includes('TypeError'), missing.stderr);

        for (const version of ['', '1.2.3']) {
            const explicit = spawnSync(process.execPath, [...args, '--project-version', version], {
                encoding: 'utf8',
            });
            assert.strictEqual(explicit.status, 0, explicit.stderr);
            const index = scip.Index.deserializeBinary(fs.readFileSync(path.join(projectRoot, 'index.scip')));
            assert.ok(
                index.documents.some((doc) =>
                    doc.occurrences.some((occurrence) =>
                        occurrence.symbol.startsWith(`scip-python python version-test ${version || '.'} `)
                    )
                )
            );
        }
    } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
    }
}

function testFailingFiles(): void {
    // macOS temporary directories can be symlinked; match the analyzer's resolved file paths.
    const projectRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'scip-failing-files-')));
    const originalWalk = TreeVisitor.prototype.walk;
    const originalWarn = console.warn;
    const originalWorkdir = process.cwd();
    const environment = path.resolve('snapshots/testEnv.json');
    const evaluators = new Map<string, unknown>();
    const warnings: string[] = [];
    let documents: string[] = [];
    let externalSymbols: string[] = [];
    // Call the indexer directly, because indexAction exits the process on errors.
    const index = () => {
        documents = [];
        externalSymbols = [];
        return new Indexer({
            projectName: 'failing-files',
            projectVersion: '1.0',
            projectRoot,
            cwd: projectRoot,
            output: 'index.scip',
            environment,
            infer: { projectVersionFromCommit: false },
            quiet: true,
            dev: false,
            showProgressRateLimit: undefined,
            writeIndex: (partialIndex) => {
                documents.push(...partialIndex.documents.map((doc) => doc.relative_path));
                externalSymbols.push(...partialIndex.external_symbols.map((symbol) => symbol.symbol));
            },
        }).index();
    };
    try {
        process.chdir(projectRoot);
        TreeVisitor.prototype.walk = function (node) {
            const name = path.basename(this.config.sourceFile.getFilePath());
            evaluators.set(name, this.config.evaluator);
            if (name.startsWith('bad')) {
                throw new RangeError(`cannot index ${name}`);
            }
            originalWalk.call(this, node);
        };
        console.warn = (message: string) => warnings.push(message);

        fs.writeFileSync('good.py', 'import os\nprint(os.getcwd())\n');
        for (const { failing, reported, more } of [
            { failing: 1, reported: 1, more: undefined },
            { failing: 5, reported: 5, more: undefined },
            { failing: 7, reported: 5, more: '... and 2 more' },
        ]) {
            const names = Array.from({ length: failing }, (_, i) => `bad${i + 1}.py`);
            names.forEach((name) => fs.writeFileSync(name, 'x = 1\n'));

            assert.deepStrictEqual(index(), names);
            assert.deepStrictEqual(documents, ['good.py']);
            assert.ok(externalSymbols.some((symbol) => symbol.endsWith('/getcwd().')));
            // Files after a failure must not reuse the evaluator that was interrupted.
            assert.notStrictEqual(evaluators.get('good.py'), evaluators.get(names[names.length - 1]));

            const reportedWarnings: string[] = warnings.splice(0);
            assert.strictEqual(reportedWarnings.length, 1);
            const warning = reportedWarnings[0];
            assert.ok(warning.includes(`omitted ${failing} of ${failing + 1} file(s)`), warning);
            names.forEach((name, i) => assert.strictEqual(warning.includes(`  ${name}`), i < reported, warning));
            assert.strictEqual(warning.match(/\.\.\. and \d+ more/)?.[0], more);
        }

        // There is nothing useful to write if every file fails.
        fs.rmSync('good.py');
        assert.throws(index, (e: any) => {
            return e.currentFilepath === path.join(projectRoot, 'bad1.py') && e.error instanceof RangeError;
        });
        assert.deepStrictEqual(warnings, []);
    } finally {
        TreeVisitor.prototype.walk = originalWalk;
        console.warn = originalWarn;
        process.chdir(originalWorkdir);
        fs.rmSync(projectRoot, { recursive: true, force: true });
    }
}

function unitTests(): void {
    testPyprojectParsing();
    testAnnotatedVariables();
    testImportRoles();
    testExternalDocumentation();
    testPyprojectLineEndings();
    testSourceSearchPaths();
    testMissingProjectVersion();
    testFailingFiles();
    pythonCLITests();
}

function snapshotTests(mode: 'check' | 'update', failFast: boolean, quiet: boolean, filterTests?: string[]): void {
    const snapshotRoot = './snapshots';
    const cwd = process.cwd();

    // Initialize assertion flags
    const fileSystem = new PyrightFileSystem(createFromRealFileSystem());
    const pathNormalizationChecks =
        !isFileSystemCaseSensitive(fileSystem) && normalizePathCase(fileSystem, cwd) !== cwd;
    const otherChecks = true;
    setGlobalAssertionFlags(pathNormalizationChecks, otherChecks);

    // Load package info to determine project name and version per test
    const packageInfoPath = path.join(snapshotRoot, 'packageInfo.json');
    const packageInfo = JSON.parse(fs.readFileSync(packageInfoPath, 'utf8'));

    const testRunner = new TestRunner({
        snapshotRoot,
        filterTests: filterTests ? filterTests.join(',') : undefined,
        failFast: failFast,
        quiet: quiet,
        mode: mode,
    });

    testRunner.runTests((testName, inputDir, outputDir) => {
        // Set context for this test
        setGlobalContext(testName);

        let projectName: string | undefined;
        let projectVersion: string | undefined;

        // Only set project name/version from packageInfo if test doesn't have its own pyproject.toml
        const testProjectRoot = path.join(inputDir, testName);
        if (!fs.existsSync(path.join(testProjectRoot, 'pyproject.toml'))) {
            projectName = packageInfo['default']['name'];
            projectVersion = packageInfo['default']['version'];
        }

        if (testName in packageInfo['special']) {
            projectName = packageInfo['special'][testName]['name'];
            projectVersion = packageInfo['special'][testName]['version'];
        }

        return processSingleTest(testName, inputDir, outputDir, {
            mode: mode,
            quiet: quiet,
            ...(projectName && { projectName }),
            ...(projectVersion && { projectVersion }),
            environment: path.join(snapshotRoot, 'testEnv.json'),
            output: 'index.scip',
            dev: false,
            cwd: path.join(inputDir, testName),
            targetOnly: undefined,
        });
    });
}

function testMain(mode: 'check' | 'update', failFast: boolean, quiet: boolean, filterTests?: string[]): void {
    unitTests();
    snapshotTests(mode, failFast, quiet, filterTests);
}

function parseFilterTests(): string[] | undefined {
    const filterIndex = process.argv.indexOf('--filter-tests');
    if (filterIndex === -1 || filterIndex + 1 >= process.argv.length) {
        return undefined;
    }
    const filterValue = process.argv[filterIndex + 1];
    return filterValue.split(',').map((test) => test.trim());
}

const filterTests = parseFilterTests();
const failFast = process.argv.indexOf('--fail-fast') !== -1;
const quiet = process.argv.indexOf('--verbose') === -1;

if (process.argv.indexOf('--check') !== -1) {
    testMain('check', failFast, quiet, filterTests);
} else {
    testMain('update', failFast, quiet, filterTests);
}
