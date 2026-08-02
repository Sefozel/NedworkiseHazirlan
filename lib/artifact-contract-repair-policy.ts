import {
  artifactContractAllowsRepairOperation,
  getArtifactContract,
  resolveNormalizedArtifactContract,
  type ArtifactRepairOperation,
} from "./artifact-contract-registry";

/**
 * Production repair capability adapter. Raw provider types are normalized only
 * at this pre-canonical repair boundary; unknown types fail closed.
 */
export function resolveAiWorkPackArtifactRepairCapability(
  artifactType: unknown,
  operation: ArtifactRepairOperation
) {
  const contract =
    getArtifactContract(artifactType) ??
    resolveNormalizedArtifactContract(artifactType);
  return contract
    ? artifactContractAllowsRepairOperation({ contract, operation })
    : false;
}
