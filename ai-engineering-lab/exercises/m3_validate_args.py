"""Check tool arguments against a schema

Task:
Check a model's arguments before running a tool. The schema has "type": "object", "properties" (each with a "type" and perhaps an "enum") and a "required" list. The types are string, integer, number and boolean. Return a list of error messages, one per problem, and an empty list when the arguments are valid. Report missing required names, unknown names, wrong types and values outside an enum.

Signature:
def validate(args: dict, schema: dict) -> list[str]

Example:
validate({"city": 5}, {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]})
# ['city must be a string']

Hints:
- Check the required names first, then walk over the names you were given.
- In Python, True is also an int. Which check must reject it?

What interviewers check:
- Messages say what was expected, so a model can fix its own call.
- You collect every problem and do not stop at the first one.
- You can say that real projects use a JSON Schema library, plus checks for business rules.
"""

# --- solution ---
TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool}


def validate(args: dict, schema: dict) -> list[str]:
    if not isinstance(args, dict):
        return ["arguments must be an object"]
    properties = schema.get("properties", {})
    errors = [f"{name} is required" for name in schema.get("required", []) if name not in args]
    for name, value in args.items():
        if name not in properties:
            errors.append(f"{name} is not a known argument")
            continue
        rule = properties[name]
        kind = rule["type"]
        wrong = not isinstance(value, TYPES[kind]) or (kind != "boolean" and isinstance(value, bool))
        if wrong:
            article = "an" if kind == "integer" else "a"
            errors.append(f"{name} must be {article} {kind}")
        elif "enum" in rule and value not in rule["enum"]:
            errors.append(f"{name} must be one of {rule['enum']}")
    return errors


# --- tests ---
import unittest

SCHEMA = {
    "type": "object",
    "properties": {
        "city": {"type": "string"},
        "seats": {"type": "integer"},
        "price": {"type": "number"},
        "indoor": {"type": "boolean"},
        "sport": {"type": "string", "enum": ["badminton", "tennis"]},
    },
    "required": ["city", "indoor"],
}


class TestValidate(unittest.TestCase):
    def test_valid(self):
        args = {"city": "Pune", "indoor": False, "seats": 2, "price": 400, "sport": "tennis"}
        self.assertEqual(validate(args, SCHEMA), [])

    def test_missing_and_unknown(self):
        self.assertEqual(validate({"town": "Pune"}, SCHEMA),
                         ["city is required", "indoor is required", "town is not a known argument"])

    def test_types(self):
        errors = validate({"city": 5, "indoor": "yes", "seats": True, "price": "4"}, SCHEMA)
        self.assertEqual(len(errors), 4)
        self.assertIn("seats must be an integer", errors)

    def test_enum(self):
        errors = validate({"city": "Pune", "indoor": True, "sport": "golf"}, SCHEMA)
        self.assertEqual(len(errors), 1)
        self.assertIn("one of", errors[0])

    def test_not_an_object(self):
        self.assertEqual(validate("city=Pune", SCHEMA), ["arguments must be an object"])


if __name__ == "__main__":
    unittest.main()
