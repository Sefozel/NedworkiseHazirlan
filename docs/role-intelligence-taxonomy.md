# Role Intelligence Taxonomy Imports

Role Intelligence uses an offline-first taxonomy strategy:

1. Download the official ESCO or O*NET dataset snapshot outside the runtime request path.
2. Import it into local taxonomy tables with dataset metadata.
3. Activate the dataset only after the import completes successfully.
4. Runtime analysis reads only the local database/index.

No live job analysis request sends job text to ESCO or O*NET services.

## Official Sources

- ESCO download page: https://esco.ec.europa.eu/en/use-esco/download
  - Current page lists ESCO dataset downloads in CSV, RDF/TTL, XML, JSON-LD and all ESCO languages.
  - Current page showed `ESCO v1.2.1` as the current version when this integration was implemented.
- O*NET Database: https://www.onetcenter.org/database.html
  - Current page showed `O*NET 30.3 Database`.
  - Preferred source for this project is the downloadable database snapshot, not Web Services.
- O*NET Database License: https://www.onetcenter.org/license_db.html
  - O*NET Database content is under CC BY 4.0.
  - Store version-specific attribution text in `TaxonomyDataset.attributionText`.

## Commands

```bash
npm run taxonomy:import:esco -- --source /path/to/esco-export --activate
npm run taxonomy:import:onet -- --source /path/to/onet-export --activate
npm run taxonomy:import:esco -- --source tests/fixtures/role-intelligence-taxonomy/esco-fixture.json --dry-run
npm run taxonomy:reindex
npm run taxonomy:status
npm run role-intelligence:evaluate -- --format json,csv,md
```

The importer supports a compact JSON fixture format for tests, ESCO CSV directory exports, and O*NET tab-delimited text directory exports. Large official dataset files should not be committed to this repository.

## Expected ESCO Files

Download the ESCO classification as CSV for the desired language, then pass the extracted directory as `--source`.

Minimum supported files:

- `occupations_<language>.csv`
- `skills_<language>.csv`
- `occupationSkillRelations_<language>.csv`

Optional supported relation files:

- `broaderRelationsOccPillar_<language>.csv`
- `broaderRelationsSkillPillar_<language>.csv`

Recommended local path:

```text
data/taxonomy/esco/v1.2.1/en/
```

## Expected O*NET Files

Download the O*NET Database text archive and pass the extracted directory as `--source`.

Minimum supported file:

- `Occupation Data.txt`

Additional supported files:

- `Alternate Titles.txt`
- `Task Statements.txt`
- `Skills.txt`
- `Knowledge.txt`
- `Work Activities.txt`
- `Detailed Work Activities.txt`
- `Technology Skills.txt`
- `Job Zones.txt`

`Job Zones.txt` is imported only as occupation metadata/reference. It is not used by the Role Intelligence seniority resolver.

Recommended local path:

```text
data/taxonomy/onet/30.3/text/
```

## Attribution Storage

Each import stores:

- provider
- dataset version
- import timestamp
- source checksum
- source filenames
- language codes
- license name
- attribution text
- active/staged status

If O*NET data is modified or enriched, the attribution text must indicate that NEDA modified the information and that USDOL/ETA has not approved, endorsed, or tested those modifications.
