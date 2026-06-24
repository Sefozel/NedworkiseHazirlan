import { runNedaEvaluationRegression } from "../tests/evaluation/run-neda-evaluation-regression";

const passed = runNedaEvaluationRegression();

console.log("NEDA evaluation regression harness passed.");
console.log(`${passed} fixtures passed.`);
