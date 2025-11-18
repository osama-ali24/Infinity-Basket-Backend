/**
 * Created by Majid on 5/9/2018.
 */
const // passport = require('passport'),
    // winston = require('winston'),
    _ = require('lodash'),
    // request = require('request'),
    responseModule = require('../../../../config/response'),
    // globalLib = require('../../globals/global.library.js'),
    asyncLib = require('async'),
    mongoose = require('mongoose'),
    userAccount = mongoose.model('accounts'),

    // axios = require('axios'),
    // multer = require('../../../../config/multer'),
    promotions = mongoose.model('promotions'),
    merchantTypes = mongoose.model('merchantTypes'),
    cities = mongoose.model('cities');

let addPromotion = (req, res, next) => {
    const label = _.startCase(_.trim(req.body.label)),
        image = _.trim(req.body.image),
        startDate = req.body.startDate,
        discountPercentage = req.body.discountPercentage,
        endDate = req.body.endDate + 84399,
        cityIds = req.body.selectedCities,
        merchantTypeIds = req.body.selectedMerchants,
        url = req.body.promotionUrl;


    let filter =
        { 'merchantData.isAdminVerified': false, 'merchantData.isAdminRejected': false };

    userAccount.find(filter, _id = 1).then((merchants) => {
        console.log("Merchants found", merchants)

        let newPromotion = {
            label: label,
            image: image,
            startDate: startDate,
            endDate: endDate,
            type: 2,
            cityIds: cityIds,
            merchantTypeIds: merchantTypeIds,
            discountPercentage,
            url: url,
            status: 1
        };

        return promotions.findOne({ label: label, status: 1, merchant: req.user._id }).then(promotionFound => {
            if (promotionFound) {
                throw { msgCode: 11038 };
            } else {
                return new promotions(newPromotion).save();
            }
        }).then(promotionCreated => {
            if (promotionCreated) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: 'Promotion created successfully.',
                    data: { promotion: promotionCreated }
                });
            } else {
                throw { msgCode: 11037 };
            }
        }).catch(err => {
            return next({ msgCode: err.msgCode || 11037 });
        });

    });



};

let getPromotionsList = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        searchText = _.trim(req.body.searchText) || '',
        city = _.trim(req.body.city),
        merchant = _.trim(req.body.merchant),
        status = parseInt(req.body.status);

    let filters = {
        label: { '$regex': searchText, '$options': 'i' },
        status: status
    };

    if (city) {
        filters.cityIds = {
            $in: [city]
        };
    }
    if (merchant) {
        filters.merchantTypeIds = {
            $in: [merchant]
        };
    }

    let totalRecords = 0;

    return promotions.count(filters).then(count => {
        totalRecords = count;
        return promotions.find(filters).populate('cityIds merchantTypeIds merchant').skip(offset).limit(limit).sort({ createdAt: -1 }).lean();
    }).then(promotionsFound => {
        responseModule.successResponse(res, {
            success: 1,
            message: 'Promotions list fetched successfully.',
            data: {
                products: promotionsFound,
                totalRecords: totalRecords
            }
        });
    }).catch(err => {
        return next({ msgCode: 11041 });
    });
};
const resultObject = {
    success: 1,
    message: '',
    data: ''
};

let getAllCitiesMerchants = (req, res, next) => {
    let merchantsCities = {};
    asyncLib.parallel([
        (citiesCb) => {
            cities.find({ isArchive: false }, { name: 1 }).then((cities) => {
                merchantsCities.cities = cities;
                citiesCb();
            }).catch((err) => {
                return citiesCb({ msgCode: 11052 });
            });
        },
        (merchantsCb) => {
            merchantTypes.find({ isArchive: false }, { name: 1 }).then((merchants) => {
                merchantsCities.merchants = merchants;
                merchantsCb();
            }).catch((err) => {
                return merchantsCb({ msgCode: 11052 });
            });
        },
    ],
        (err) => {
            if (err) {
                return next(err);
            } else {
                resultObject.message = 'Merchant and Cities fetched successfully.';
                resultObject.data = merchantsCities;
                responseModule.successResponse(res, resultObject);
                //  logger.createLog('info', 'normal',req.user.name+' has '+resultObject.message ,req.user.userType,req.user._id,{}, req.clientIp);
            }
        });
};
let updatePromotion = (req, res, next) => {
    const promotionId = req.body.promotionId,
        status = parseInt(req.body.status);

    if ([1, 2].indexOf(status) === -1) {
        return next({ msgCode: 11051 });
    }

    let filters = {
        _id: promotionId
    },
        fields = {
            status: status
        };

    return promotions.findOneAndUpdate(filters, fields, { new: true }).then(promotionUpdated => {
        if (promotionUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: 'Promotions status updated successfully.',
                data: {
                    promotion: promotionUpdated
                }
            });
        } else {
            throw { msgCode: 11050 };
        }
    }).catch(err => {
        return next({ msgCode: err.msgCode || 11050 });
    });
};

module.exports = {
    addPromotion,
    getPromotionsList,
    getAllCitiesMerchants,
    updatePromotion
};