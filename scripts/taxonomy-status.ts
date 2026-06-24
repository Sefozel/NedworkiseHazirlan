import { taxonomyStatus } from "../lib/role-intelligence/importer";

taxonomyStatus()
  .then((status) => {
    console.log(JSON.stringify({ datasets: status }, null, 2));
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
