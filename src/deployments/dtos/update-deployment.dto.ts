import { OmitType, PartialType } from "@nestjs/swagger";
import { CreateDeploymentDto } from "./create-deployment.dto";

// A deployment records what happened: who ran it, against which service and
// environment. Only the mutable outcome fields can change afterwards.
export class UpdateDeploymentDto extends PartialType(
    OmitType(CreateDeploymentDto, ['deployedBy', 'service', 'targetEnv'] as const),
) {}
