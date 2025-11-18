/**
 * Created by Majid on 5/9/2018.
 */
const winston = require('winston'),
    _ = require('lodash'),
    responseModule = require('../../../../../config/response'),
    // globalLib = require('../../globals/global.library.js'),
    mongoose = require('mongoose'),
    webBanner = mongoose.model('webBanner');


let getWebBannerList = async (req, res, next) => {
    try {
        const offset = parseInt(req.body.offset) || 0,
            limit = parseInt(req.body.limit) || 20,
            searchText = _.trim(req.body.searchText) || '',
            status = parseInt(req.body.status);

        let filters = {
            status: { $eq: status }
        };

        if (searchText !== '') {
            filters.name = { '$regex': searchText, '$options': 'i' };
        }

        let totalRecords = await webBanner.count(filters);
        let webBanners = await webBanner.find(filters).skip(offset).limit(limit).sort({ createdAt: -1 }).lean();

        return responseModule.successResponse(res, {
            success: 1,
            message: 'Web banner list fetched successfully.',
            data: {
                webBanners,
                totalRecords: totalRecords
            }
        });

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11200 });
    }
};

let addWebBanner = async (req, res, next) => {
    try {
        let newWebBanner = {
            type: parseInt(req.body.type),
            startDate: parseInt(req.body.startDate),
            endDate: parseInt(req.body.endDate),
            url: _.trim(req.body.url),
            status: 1
        };

        const newlyCreatedWebBanner = new webBanner(newWebBanner);

        newlyCreatedWebBanner.save(err => {
            if (err) {
                throw { msgCode: 11201 };
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Web Banner created successfully.',
                    data: { webBanner: newlyCreatedWebBanner }
                });
            }
        });
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11201 });
    }
};

let toggleWebBanner = async (req, res, next) => {

    try {
        let updatedFields = {
            status: (req.body.status) ? 1 : 0,
        };

        let isUpdated = await webBanner.findOneAndUpdate({
            _id: _.trim(req.body._id),
            status: { $lt: 2 }
        }, updatedFields, { new: true });

        if (isUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner status updated successfully.',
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

let deleteWebBanner = async (req, res, next) => {
    try {
        let updatedFields = {
            status: 3
        };

        let isUpdated = await webBanner.findOneAndUpdate({
            _id: _.trim(req.body._id),
            status: { $lte: 2 }
        }, updatedFields, { new: true });

        if (isUpdated && isUpdated.status === 3) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner deleted successfully.',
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

let getWebBannerDetail = async (req, res, next) => {
    try {

        if (!req.params.webBannerId) {
            return next({ msgCode: 11220 });
        }

        let webBannerDetail = await webBanner.findOne({ _id: _.trim(req.params.webBannerId) });

        if (webBannerDetail) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Web Banner detail fetched successfully.',
                data: { webBannerDetail: webBannerDetail }
            });
        } else {
            return next({ msgCode: 11224 });
        }

    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11223 });
    }
};

let bannerMediaUploaded = async (req, res, next) => {
    try {
        if (req.files && req.files.length > 0) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Banner Video upload successfully.',
                data: { url: req.files[0].location }
            });
        } else {
            return next({ msgCode: 11225 });
        }
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 11225 });
    }
};

module.exports = {
    getWebBannerList,
    addWebBanner,
    toggleWebBanner,
    deleteWebBanner,
    getWebBannerDetail,
    bannerMediaUploaded,
};