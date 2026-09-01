import * as Joi from 'joi';
import { Environment } from '../enum/environment.enum';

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
    TELEMETRY_ENDPOINT: Joi.string().optional(),
    PROMETHEUS_PORT: Joi.number().port().default(9000),
    CORS_ALLOW_ORIGIN: Joi.string().required(),
    MONGO_URI: Joi.string().required(),
    JENKINS_URL: Joi.string().required(),
    JENKINS_USER: Joi.string().required(),
    JENKINS_TOKEN: Joi.string().required(),
    GRAFANA_URL: Joi.string().required(),
    GRAFANA_TOKEN: Joi.string().required(),
    /** App Platform namespace: 'default' for self-hosted Grafana, 'stacks-<id>' on Grafana Cloud. */
    GRAFANA_NAMESPACE: Joi.string().default('default'),
});
