import assert from "node:assert/strict";
import {
  buildAiWorkPackPrompt,
  compileAiWorkPackOutput,
  type AiWorkPackOutput,
} from "../lib/scenario-work-pack-ai";
import {
  buildAiWorkPackTestInput,
  buildValidAiWorkPackOutput,
} from "./scenario-work-pack-ai-fixtures";

function main() {
  const input = buildAiWorkPackTestInput();
  const promptText = buildAiWorkPackPrompt(input)
    .map((message) => message.content)
    .join("\n");
  assert.doesNotMatch(
    promptText,
    /include every row field from the schema; use null for fields that do not apply/i
  );
  assert.match(promptText, /rows\[\]\.cells\[\]\.columnId/);
  assert.match(promptText, /Do not create unused placeholder columns/);

  const output = buildValidAiWorkPackOutput();
  const valid = compileAiWorkPackOutput(input, output);
  assert.equal(valid.validation.ok, true, valid.validation.errors.join("; "));

  const suppliedMetric = dynamicTableOutput(
    ["km_total", "fuel_liters", "liters_per_100_km"],
    [[320, 50.4, 99]]
  );
  assert.deepEqual(compiledTable(input, suppliedMetric).rows[0], {
    km_total: 320,
    fuel_liters: 50.4,
    liters_per_100_km: 99,
  });

  const relational = dynamicTableOutput(
    ["tenant_id", "job_id", "application_id"],
    [
      ["tenant_1", "job_1", "application_1"],
      ["tenant_2", "job_2", "application_2"],
    ]
  );
  assert.deepEqual(compiledTable(input, relational).columns.map((column) => column.name), [
    "tenant_id",
    "job_id",
    "application_id",
  ]);
  assert.deepEqual(compiledTable(input, relational).rows[0], {
    tenant_id: "tenant_1",
    job_id: "job_1",
    application_id: "application_1",
  });

  const accessibility = dynamicTableOutput(
    ["selector", "accessibility_issue", "evidence"],
    [["#submit", "Eksik erişilebilir ad", "Buton yalnız ikon içeriyor"]]
  );
  assert.deepEqual(
    compiledTable(input, accessibility).columns.map((column) => column.name),
    ["selector", "accessibility_issue", "evidence"]
  );

  const scalarAndEmptyColumns = buildValidAiWorkPackOutput();
  setDynamicTable(scalarAndEmptyColumns, {
    columns: ["zero_value", "false_value", "null_only", "blank_only", "missing_only"],
    rows: [
      {
        cells: [
          { columnId: "zero_value", cellValue: 0 },
          { columnId: "false_value", cellValue: false },
          { columnId: "null_only", cellValue: null },
          { columnId: "blank_only", cellValue: "   " },
        ],
      },
    ],
  });
  const scalarTable = compiledTable(input, scalarAndEmptyColumns);
  assert.deepEqual(
    scalarTable.columns.map((column) => column.name),
    ["zero_value", "false_value"]
  );
  assert.deepEqual(scalarTable.rows, [{ zero_value: 0, false_value: false }]);

  const undefinedColumn = buildValidAiWorkPackOutput();
  setDynamicTable(undefinedColumn, {
    columns: ["tenant_id"],
    rows: [
      {
        cells: [
          { columnId: "tenant_id", cellValue: "tenant_1" },
          { columnId: "unknown_id", cellValue: "x" },
        ],
      },
    ],
  });
  assert.throws(
    () => compileAiWorkPackOutput(input, undefinedColumn),
    /references undefined column unknown_id/
  );

  const duplicateColumn = buildValidAiWorkPackOutput();
  setDynamicTable(duplicateColumn, {
    columns: ["tenant_id", "tenant_id"],
    rows: [{ cells: [{ columnId: "tenant_id", cellValue: "tenant_1" }] }],
  });
  assert.throws(
    () => compileAiWorkPackOutput(input, duplicateColumn),
    /duplicate column id tenant_id/
  );

  const duplicateCell = buildValidAiWorkPackOutput();
  setDynamicTable(duplicateCell, {
    columns: ["tenant_id"],
    rows: [
      {
        cells: [
          { columnId: "tenant_id", cellValue: "tenant_1" },
          { columnId: "tenant_id", cellValue: "tenant_2" },
        ],
      },
    ],
  });
  assert.throws(
    () => compileAiWorkPackOutput(input, duplicateCell),
    /contains duplicate cell tenant_id/
  );

  console.log("artifact-data-compiler tests passed");
}

function dynamicTableOutput(columnIds: string[], values: unknown[][]) {
  const output = buildValidAiWorkPackOutput();
  setDynamicTable(output, {
    columns: columnIds,
    rows: values.map((row) => ({
      cells: columnIds.map((columnId, index) => ({
        columnId,
        cellValue: row[index] as string | number | boolean | null,
      })),
    })),
  });
  return output;
}

function setDynamicTable(
  output: AiWorkPackOutput,
  table: {
    columns: string[];
    rows: Array<{
      cells: Array<{
        columnId: string;
        cellValue: string | number | boolean | null;
      }>;
    }>;
  }
) {
  const artifact = output.artifacts.find((item) => item.id === "art_usage_table");
  assert.ok(artifact);
  artifact.content.columns = table.columns.map((id) => ({
    id,
    label: id,
    description: null,
  }));
  artifact.content.rows = table.rows;
  artifact.referencedFieldIds = [...table.columns];
  const projectedColumnIds = table.columns.filter((columnId) =>
    table.rows.some((row) =>
      row.cells.some(
        (cell) =>
          cell.columnId === columnId &&
          cell.cellValue !== null &&
          (typeof cell.cellValue !== "string" || cell.cellValue.trim().length > 0)
      )
    )
  );
  const evidenceColumnIds = projectedColumnIds.length
    ? projectedColumnIds
    : table.columns.slice(0, 1);
  for (const question of output.questions.filter((item) =>
    item.referencedArtifactIds.includes("art_usage_table")
  )) {
    for (const criterion of question.rubricCriteria) {
      if (
        !criterion.evidenceRefs.some(
          (ref) => ref.artifactId === "art_usage_table"
        )
      ) {
        continue;
      }
      criterion.evidenceRefs = [
        ...criterion.evidenceRefs.filter(
          (ref) => ref.artifactId !== "art_usage_table"
        ),
        ...evidenceColumnIds.map((fieldId) => ({
          artifactId: "art_usage_table",
          fieldId,
        })),
      ];
    }
  }
  const finding = output.expectedFindings.find((item) =>
    item.requiredEvidenceRefs.some(
      (ref) => ref.artifactId === "art_usage_table"
    )
  );
  if (finding) {
    finding.requiredEvidenceRefs = evidenceColumnIds.map((fieldId) => ({
      artifactId: "art_usage_table",
      fieldId,
    }));
  }
}

function compiledTable(
  input: ReturnType<typeof buildAiWorkPackTestInput>,
  output: AiWorkPackOutput
) {
  const compiled = compileAiWorkPackOutput(input, output);
  const artifact = compiled.publicPack.artifacts.find(
    (item) => item.id === "art_usage_table"
  );
  assert.ok(artifact);
  return artifact.content as {
    columns: Array<{ name: string }>;
    rows: Array<Record<string, unknown>>;
  };
}

main();
