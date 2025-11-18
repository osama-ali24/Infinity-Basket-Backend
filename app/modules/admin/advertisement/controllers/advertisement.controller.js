/**
 * Created by Majid on 5/9/2018.
 */
const winston = require('winston'),
    _ = require('lodash'),
    responseModule = require('../../../../../config/response'),
    // globalLib = require('../../globals/global.library.js'),
    mongoose = require('mongoose'),
    advertisement = mongoose.model('advertisement'),
    cities = mongoose.model('cities');


let getAdvertismentList = async (req, res, next) => {
    try {
        const offset = parseInt(req.body.offset) || 0,
            limit = parseInt(req.body.limit) || 20,
            searchText = _.trim(req.body.searchText) || '',
            city = _.trim(req.body.city),
            status = parseInt(req.body.status);

        let filters = {
            status: { $eq: status }
        };

        if (searchText !== '') {
            filters.name = { '$regex': searchText, '$options': 'i' };
        }

        if (city) {
            filters.cityIds = {
                $in: [city]
            };
        }

        let totalRecords = await advertisement.count(filters);


        let advertisements = await advertisement.find(filters).populate('cityIds', ['_id', 'name', 'address', 'city', 'country']).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Advertisement list fetched successfully.',
            data: {
                advertisements: advertisements,
                totalRecords: totalRecords
            }
        });

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11200 });
    }
};

let isValidCityIds = async (req, res, next) => {
    try {
        let cityIds = req.body.cityIds;

        if (req.body.cityIds && cityIds.length > 0) {
            let filters = {
                _id: {
                    $in: cityIds,
                },
                isArchive: false
            };

            let isCitiesExists = await cities.find(filters);

            if (isCitiesExists.length === cityIds.length) {
                return next();
            } else {
                return next({ msgCode: 11214 });
            }
        } else {
            return next();
        }
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11219 });
    }
};

let addAdvertisement = async (req, res, next) => {
    try {
        let newAdvertisement = {
            type: parseInt(req.body.type),
            name: _.trim(req.body.name),
            redirectUrl: _.trim(req.body.redirectUrl),
            startDate: parseInt(req.body.startDate),
            endDate: parseInt(req.body.endDate),
            imageUrl: _.trim(req.body.imageUrl),
            duration: parseInt(req.body.duration),
            status: 1,
            cityIds: req.body.cityIds,
            screensForBannerAdd: (req.body.screensForBannerAdd) ? req.body.screensForBannerAdd : [],
            fullScreenAddoptions: (req.body.fullScreenAddoptions) ? req.body.fullScreenAddoptions : []
        };

        if (req.body.priority) {
            newAdvertisement.priority = parseInt(req.body.priority);
        }

        const newlyCreatedAdvertisement = new advertisement(newAdvertisement);

        newlyCreatedAdvertisement.save(err => {
            if (err) {
                throw { msgCode: 11201 };
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Advertisement created successfully.',
                    data: { advertisement: newlyCreatedAdvertisement }
                });
            }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11201 });
    }
};

let editAdvertisement = async (req, res, mext) => {
    try {
        let updatedFields = {
            type: parseInt(req.body.type),
            name: _.trim(req.body.name),
            redirectUrl: _.trim(req.body.redirectUrl),
            startDate: parseInt(req.body.startDate),
            endDate: parseInt(req.body.endDate),
            imageUrl: _.trim(req.body.imageUrl),
            duration: parseInt(req.body.duration),
            cityIds: req.body.cityIds,
            screensForBannerAdd: req.body.screensForBannerAdd,
            fullScreenAddoptions: req.body.fullScreenAddoptions
        };

        if (req.body.priority) {
            updatedFields.priority = parseInt(req.body.priority);
        }

        let isUpdated = await advertisement.findOneAndUpdate({ _id: _.trim(req.body._id) }, updatedFields, { new: true });

        if (isUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Advertisement updated successfully.',
                data: { isUpdated: true }
            });
        } else {
            return next({ msgCode: 11221 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11221 });
    }
};

let toggleAdvertisement = async (req, res, next) => {

    try {
        let updatedFields = {
            status: (req.body.status) ? 1 : 0,
        };

        let isUpdated = await advertisement.findOneAndUpdate({ _id: _.trim(req.body._id), status: { $lt: 2 } }, updatedFields, { new: true });

        if (isUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Advertisement status updated successfully.',
                data: { isUpdated: true }
            });
        } else {
            return next({ msgCode: 11221 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11221 });
    }
};

let deleteAdvertisement = async (req, res, next) => {
    try {
        let updatedFields = {
            status: 3,
        };

        let isUpdated = await advertisement.findOneAndUpdate({ _id: _.trim(req.body._id), status: { $lte: 2 } }, updatedFields, { new: true });

        if (isUpdated && isUpdated.status === 3) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Advertisement deleted successfully.',
                data: { isDeleted: true }
            });
        } else {
            return next({ msgCode: 11222 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11222 });
    }
};

let getAdvertismentDetail = async (req, res, next) => {
    try {

        if (!req.params.advertismentId) {
            return next({ msgCode: 11220 });
        }

        let advertisementDetail = await advertisement.findOne({ _id: _.trim(req.params.advertismentId) }).populate('cityIds', ['_id', 'name', 'address', 'city', 'country']);

        if (advertisementDetail) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Advertisement detail successfully.',
                data: { advertisementDetail: advertisementDetail }
            });
        } else {
            return next({ msgCode: 11224 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11223 });
    }
};

module.exports = {
    getAdvertismentList,
    isValidCityIds,
    addAdvertisement,
    editAdvertisement,
    toggleAdvertisement,
    deleteAdvertisement,
    getAdvertismentDetail,
};