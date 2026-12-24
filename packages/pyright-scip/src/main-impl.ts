import * as fs from 'fs';
import * as path from 'path';

import { scip } from './scip';
import { diffSnapshot, formatSnapshot, writeSnapshot } from './lib';
import { Input } from './lsif-typescript/Input';
import { join } from 'path';
import { IndexOptions, SnapshotOptions, mainCommand } from './MainCommand';
import { sendStatus, setQuiet, setShowProgressRateLimit } from './status';
import { Indexer, MissingProjectVersionError } from './indexer';
import { exit } from 'process';

/** Returns the relative paths of the files that were omitted from the index because of errors. */
export function indexAction(options: IndexOptions): string[] {
    setQuiet(options.quiet);
    if (options.showProgressRateLimit !== undefined) {
        setShowProgressRateLimit(options.showProgressRateLimit);
    }

    const projectRoot = options.cwd;
    const environment = options.environment;

    const originalWorkdir = process.cwd();
    process.chdir(projectRoot);

    // In the relative path case, we use projectRoot rather than
    // originalWorkdir because:
    // 1. To preserve back-compat in case anyone is relying on projectRoot
    // 2. The actual CLI flag for specifying the project root is --cwd,
    //    which may lead to the expectation that output is considered
    //    relative to the project root.
    const outputFile = path.isAbsolute(options.output) ? options.output : path.join(projectRoot, options.output);
    const output = fs.openSync(outputFile, 'w');
    let omittedFiles: string[];

    try {
        let indexer = new Indexer({
            ...options,
            projectRoot,
            environment,
            infer: options.infer ?? { projectVersionFromCommit: true },
            writeIndex: (partialIndex: scip.Index): void => {
                fs.writeSync(output, partialIndex.serializeBinary());
            },
        });

        sendStatus(`Indexing ${projectRoot} with version ${indexer.scipConfig.projectVersion}`);

        omittedFiles = indexer.index();
    } catch (e) {
        if (e instanceof MissingProjectVersionError) {
            console.error('Could not determine the project version. Pass one explicitly with --project-version.');
        } else {
            console.warn(
                '\n\nExperienced Fatal Error While Indexing:\nPlease create an issue at github.com/sourcegraph/scip-python:',
                e
            );
        }
        process.chdir(originalWorkdir);
        exit(1);
    }

    fs.close(output);

    process.chdir(originalWorkdir);

    return omittedFiles;
}

function snapshotAction(snapshotRoot: string, options: SnapshotOptions): void {
    const subdir: string = options.only;
    const inputDirectory = path.resolve(join(snapshotRoot, 'input'));
    const outputDirectory = path.resolve(join(snapshotRoot, 'output'));

    let snapshotDirectories = fs.readdirSync(inputDirectory);
    if (subdir) {
        console.assert(snapshotDirectories.find((val) => val === subdir) !== undefined);
        snapshotDirectories = [subdir];
    }

    for (const snapshotDir of snapshotDirectories) {
        let projectRoot = join(inputDirectory, snapshotDir);
        console.assert(fs.lstatSync(projectRoot).isDirectory());
        console.log(`Output path = ${options.output}`);

        const omittedFiles = indexAction({
            projectName: options.projectName,
            projectVersion: options.projectVersion,
            projectNamespace: options.projectNamespace,
            environment: options.environment ? path.resolve(options.environment) : undefined,
            dev: options.dev,
            output: path.join(projectRoot, options.output),
            cwd: projectRoot,
            targetOnly: options.targetOnly,
            infer: { projectVersionFromCommit: false },
            quiet: options.quiet,
            showProgressRateLimit: undefined,
        });

        const scipIndexPath = path.join(projectRoot, options.output);
        const scipIndex = scip.Index.deserializeBinary(fs.readFileSync(scipIndexPath));

        // Omitted files have no document to compare below.
        let hasDiff = omittedFiles.length > 0;
        for (const doc of scipIndex.documents) {
            if (doc.relative_path.startsWith('..')) {
                continue;
            }

            const inputPath = path.join(projectRoot, doc.relative_path);
            const input = Input.fromFile(inputPath);
            const obtained = formatSnapshot(input, doc, scipIndex.external_symbols);
            const relativeToInputDirectory = path.relative(projectRoot, inputPath);
            const outputPath = path.resolve(outputDirectory, snapshotDir, relativeToInputDirectory);

            if (options.check) {
                const diffResult = diffSnapshot(outputPath, obtained);
                hasDiff = hasDiff || diffResult === 'different';
            } else {
                writeSnapshot(outputPath, obtained);
            }
        }
        if (hasDiff) {
            exit(1);
        }
    }
}

export function main(argv: string[]): void {
    const command = mainCommand(indexAction, snapshotAction, (_) => {
        throw 'not yet implemented';
        // console.log('ENVIRONMENT OPTIONS', options);
        // console.log(getEnvironment(new Set(), '', undefined));
    });
    command.parse(argv);
}
