from .. import types as models
from ..types import User
from . import helpers
from .helpers import greet

print(greet(models.User()), helpers.greet(User()))
