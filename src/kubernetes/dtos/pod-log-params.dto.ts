import { ApiProperty, PickType } from "@nestjs/swagger";
import { PodQueryDto } from "./pod-query.dto";
import { IsNotEmpty, IsString } from "class-validator";


export class PodLogParamsDto extends PickType(PodQueryDto, ['namespace'] as const) {
    @ApiProperty({
        description: 'The name of the service pod to query logs for',
        example: 'service-provisioning-platform-api',
    })
    @IsString()
    @IsNotEmpty()
    serviceName!: string;
}