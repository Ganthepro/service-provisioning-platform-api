import mongoose, { FilterQuery } from 'mongoose';
import { PaginationQueryDto } from './dtos';

export class PaginationFeatures<T> {
    mongooseQuery: mongoose.Query<T[], T>;
    query: PaginationQueryDto;
    total!: mongoose.Query<number, T>;

    constructor(
        mongooseQuery: mongoose.Query<T[], T>,
        query: PaginationQueryDto,
    ) {
        this.mongooseQuery = mongooseQuery;
        this.query = query;
    }

    filter(filter?: FilterQuery<T>) {
        const queryObj = { ...this.query };
        const excludedFields = ['page', 'sort', 'limit'];
        excludedFields.forEach((fields) => {
            delete queryObj[fields];
        });
        // Optional DTO fields are present but undefined; Mongoose would cast
        // those to a null match and return nothing, so drop them.
        Object.keys(queryObj).forEach((field) => {
            if (queryObj[field] === undefined) delete queryObj[field];
        });
        this.mongooseQuery = this.mongooseQuery.find({
            ...queryObj,
            ...filter,
        });
        const clonedQuery = this.mongooseQuery.clone();
        this.total = clonedQuery.countDocuments();
        return this;
    }

    pagination() {
        const page = this.query.page;
        const limit = this.query.limit;
        const skip = (page - 1) * limit;
        this.mongooseQuery = this.mongooseQuery.skip(skip).limit(limit);
        return this;
    }

    sorting() {
        if (this.query.sort)
            this.mongooseQuery = this.mongooseQuery.sort(this.query.sort);
        else this.mongooseQuery = this.mongooseQuery.sort('-createdAt');
        return this;
    }

    populate(options: mongoose.PopulateOptions) {
        this.mongooseQuery = this.mongooseQuery.populate(options);
        return this;
    }
}