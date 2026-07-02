import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { neon } from "@neondatabase/serverless";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

config({ path: path.join(__dirname, "..", ".env") });

const sql = neon(process.env.DATABASE_URL!);

const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1-pRh7qYCVKbKDTBP6RiT6NBtzlChWOiY7jrfKJS3x5w/export?format=csv&gid=1187046619";

const columns = [
  "arxiv_id", "title", "authors", "published_date", "paper_url",
  "pdf_url", "github_url", "github_stars", "github_forks", "language",
] as const;

type SheetRow = Record<(typeof columns)[number], string>;

function parseCsvLine(line: string) {
  const values: string[] = [];
  let value = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    const nextChar = line[i + 1];
    if (char === '"' && inQuotes && nextChar === '"') { value += '"'; i += 1; }
    else if (char === '"') { inQuotes = !inQuotes; }
    else if (char === "," && !inQuotes) { values.push(value); value = ""; }
    else { value += char; }
  }
  values.push(value);
  return values;
}

function parseCsv(csv: string): SheetRow[] {
  const rows: string[][] = [];
  let line = "";
  let inQuotes = false;
  for (let i = 0; i < csv.length; i += 1) {
    const char = csv[i];
    const nextChar = csv[i + 1];
    if (char === '"' && inQuotes && nextChar === '"') { line += char + nextChar; i += 1; }
    else if (char === '"') { inQuotes = !inQuotes; line += char; }
    else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (line.trim()) rows.push(parseCsvLine(line));
      line = "";
      if (char === "\r" && nextChar === "\n") i += 1;
    } else { line += char; }
  }
  if (line.trim()) rows.push(parseCsvLine(line));
  return rows.slice(1).map((values) => {
    return columns.reduce((row, column, index) => {
      row[column] = values[index]?.trim() ?? "";
      return row;
    }, {} as SheetRow);
  });
}

function nullable(value: string) {
  return value || null;
}

function parseDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function upsertWithRetry(row: SheetRow, maxRetries = 8) {
  const slug = row.arxiv_id;
  const publicationDate = parseDate(row.published_date);
  const githubStars = parseInt(row.github_stars, 10) || 0;
  const githubForks = parseInt(row.github_forks, 10) || 0;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await sql`
        INSERT INTO papers (
          id, arxiv_id, slug, title, publication_date,
          paper_url, pdf_url, github_url, github_stars, github_forks, language,
          created_at
        )
        VALUES (
          gen_random_uuid(), ${row.arxiv_id}, ${slug}, ${row.title}, ${publicationDate},
          ${nullable(row.paper_url)}, ${nullable(row.pdf_url)}, ${nullable(row.github_url)},
          ${githubStars}, ${githubForks}, ${nullable(row.language)},
          now()
        )
        ON CONFLICT (arxiv_id) DO UPDATE SET
          title = EXCLUDED.title,
          publication_date = EXCLUDED.publication_date,
          paper_url = EXCLUDED.paper_url,
          pdf_url = EXCLUDED.pdf_url,
          github_url = EXCLUDED.github_url,
          github_stars = EXCLUDED.github_stars,
          github_forks = EXCLUDED.github_forks,
          language = EXCLUDED.language
      `;
      return;
    } catch (err) {
      if (attempt === maxRetries) {
        console.error(`Failed on arxiv_id=${row.arxiv_id} after ${maxRetries} attempts`);
        throw err;
      }
      const backoff = 1000 * attempt;
      console.warn(`Retry ${attempt} for arxiv_id=${row.arxiv_id} after ${backoff}ms...`);
      await sleep(backoff);
    }
  }
}

async function main() {
  const response = await fetch(SHEET_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch CSV: ${response.status} ${response.statusText}`);
  }

  const csv = await response.text();
  const rows = parseCsv(csv).filter((row) => row.arxiv_id);
  let totalImported = 0;

  for (const row of rows) {
    await upsertWithRetry(row);
    totalImported += 1;
    if (totalImported % 100 === 0) {
      console.log(`Imported ${totalImported} papers`);
    }
  }

  console.log(`Done! Total papers imported: ${totalImported}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});