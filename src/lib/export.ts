export type ExportColumn<T extends Record<string, unknown>> = {
  key: keyof T & string;
  label: string;
};

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) so exported
 * CSV/Excel files cannot execute formulas when opened in Excel or LibreOffice.
 */
export function safeCellText(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  const str = raw instanceof Date ? raw.toISOString() : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsv<T extends Record<string, unknown>>(columns: ExportColumn<T>[], rows: T[]): string {
  const header = columns.map((c) => escapeCsvCell(safeCellText(c.label))).join(",");
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(safeCellText(row[c.key]))).join(","),
  );
  // UTF-8 BOM ensures Bangla and Unicode text render cleanly in Excel.
  return `\uFEFF${[header, ...lines].join("\r\n")}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates an Excel-compatible SpreadsheetML (.xls) XML workbook with a bold
 * header row and formula-injection protection.
 */
export function buildExcelXml<T extends Record<string, unknown>>(
  sheetName: string,
  columns: ExportColumn<T>[],
  rows: T[],
): string {
  const cleanSheet = escapeXml(sheetName.replace(/[\\/?*[\]:]/g, "").slice(0, 31) || "Report");
  const headerCells = columns
    .map((c) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(safeCellText(c.label))}</Data></Cell>`)
    .join("");
  const dataRows = rows
    .map((row) => {
      const cells = columns
        .map((c) => {
          const val = row[c.key];
          if (typeof val === "number" && Number.isFinite(val)) {
            return `<Cell><Data ss:Type="Number">${val}</Data></Cell>`;
          }
          return `<Cell><Data ss:Type="String">${escapeXml(safeCellText(val))}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#EEF1FD" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${cleanSheet}">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;
}
