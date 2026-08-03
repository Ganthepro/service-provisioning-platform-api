import { JobResponseDto } from '../../shared/dtos';
import { DestroyJobDocument } from '../destroy-job.schema';

/**
 * A destroy job adds no fields of its own — `serviceName` on the base is all the
 * pipeline needs. The class exists so the endpoint documents a concrete type.
 */
export class DestroyJobResponseDto extends JobResponseDto {
  constructor(job: DestroyJobDocument) {
    super(job);
  }
}
