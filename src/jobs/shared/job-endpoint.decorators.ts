import { HttpCode, HttpStatus, Type, applyDecorators } from '@nestjs/common';
import { ApiParam, ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from 'src/shared/dtos/error-response.dto';

export const ID_PARAM = {
  name: 'id',
  description: 'The unique identifier of the job',
  type: String,
};

/** Responses shared by all four trigger endpoints. */
export const TriggerResponses = (responseType: Type<unknown>) =>
  applyDecorators(
    HttpCode(HttpStatus.CREATED),
    ApiResponse({
      status: HttpStatus.CREATED,
      description: 'Job recorded and the Jenkins pipeline triggered',
      type: responseType,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid job payload',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Referenced microservice or template not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      description: 'Internal server error',
      type: ErrorResponseDto,
    }),
  );

/** Responses shared by all four per-type `findOne` endpoints. */
export const ReadResponses = (responseType: Type<unknown>) =>
  applyDecorators(
    ApiParam(ID_PARAM),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Job found successfully',
      type: responseType,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Job not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      description: 'Internal server error',
      type: ErrorResponseDto,
    }),
  );

/** Responses shared by all four status-callback endpoints. */
export const StatusResponses = (responseType: Type<unknown>) =>
  applyDecorators(
    HttpCode(HttpStatus.OK),
    ApiParam(ID_PARAM),
    ApiResponse({
      status: HttpStatus.OK,
      description: 'Job status updated successfully',
      type: responseType,
    }),
    ApiResponse({
      status: HttpStatus.BAD_REQUEST,
      description: 'Invalid status payload',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.NOT_FOUND,
      description: 'Job not found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      description: 'Internal server error',
      type: ErrorResponseDto,
    }),
  );
