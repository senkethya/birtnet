"""Small synthetic parity and graph checks. No weights or photographs required."""
import tempfile
import unittest
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto, helper

from export_image import DIM, INPUT, OPSET, OUTPUT, compare, inspect_graph


class ExportTests(unittest.TestCase):
    def setUp(self):
        self.x = np.zeros(OUTPUT, dtype=np.float32)
        self.x[0, 0] = 1
        self.matrix = np.eye(7, DIM, dtype=np.float32)

    def test_identical_inputs_with_ties(self):
        result = compare(self.x, self.x, self.matrix)
        self.assertTrue(result["passed"])
        self.assertEqual(result["onnxTopFive"], list(range(5)))
        self.assertEqual(result["changedPositions"], 0)

    def test_near_tie_changes_top_five(self):
        shifted = self.x.copy()
        shifted[0, 6] = 1e-6
        result = compare(self.x, shifted, self.matrix)
        self.assertFalse(result["sameTopFive"])
        self.assertFalse(result["passed"])

    def test_large_drift_fails_even_if_top_five_match(self):
        shifted = self.x.copy()
        shifted[0, 1] = 0.01
        shifted /= np.linalg.norm(shifted)
        result = compare(self.x, shifted, self.matrix)
        self.assertTrue(result["sameTopFive"])
        self.assertFalse(result["passed"])

    def test_invalid_features(self):
        for bad in (self.x[0], self.x.astype(np.float16), self.x * np.nan, self.x * 0):
            with self.assertRaises(ValueError):
                compare(self.x, bad, self.matrix)

    def test_graph_contract(self):
        pixels = helper.make_tensor_value_info("pixels", TensorProto.FLOAT, INPUT)
        output = helper.make_tensor_value_info("embedding", TensorProto.FLOAT, OUTPUT)
        value = helper.make_tensor("value", TensorProto.FLOAT, OUTPUT, self.x.flatten())
        node = helper.make_node("Constant", [], ["embedding"], value=value)
        graph = helper.make_graph([node], "fixture", [pixels], [output])
        model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", OPSET)])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "fixture.onnx"
            onnx.save(model, path)
            self.assertEqual(inspect_graph(path)["operators"], {"Constant": 1})
            model.graph.input[0].type.tensor_type.shape.dim[0].dim_value = 2
            onnx.save(model, path)
            with self.assertRaisesRegex(ValueError, "pixels shape"):
                inspect_graph(path)


if __name__ == "__main__":
    unittest.main()
