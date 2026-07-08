import * as Joi from 'joi';
import { Environment } from '../enum/environement.enum';

export const dotenvConfig = Joi.object({
    PORT: Joi.number().port(),
    ENVIRONMENT: Joi.string()
        .valid(...Object.values(Environment))
        .default(Environment.Development),
    IS_DEVELOPMENT: Joi.boolean().when('ENVIRONMENT', {
        is: Joi.equal(Environment.Development),
        then: Joi.boolean().default(true),
        otherwise: Joi.boolean().default(false),
    }),
    SERVICE_NAME: Joi.string().required(),
    TELEMETRY_ENDPOINT: Joi.string().required(),
    PROMETHEUS_PORT: Joi.number().port().default(9000),
});
