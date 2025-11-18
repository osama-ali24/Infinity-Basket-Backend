/*
    Programmer: Muhammad Waqar
    Date: February 12, 2018.
    This controller will be used for both user and service provider accounts
*/

const {
    isNumber
} = require("lodash");

const _ = require("lodash"),
    winston = require("winston"),
    asyncLib = require("async"),
    moment = require("moment"),
    request = require("request"),
    mongoose = require("mongoose"),
    // globalLib = require('../../globals/global.library'),
    accounts = mongoose.model("accounts"),
    categories = mongoose.model("categories"),
    cities = mongoose.model("cities"),
    products = mongoose.model("products"),
    settings = mongoose.model("settings"),
    promotions = mongoose.model("promotions"),
    promoCodes = mongoose.model("promoCodes"),
    userPromos = mongoose.model("userPromos"),
    contactDataModel = mongoose.model("contactData"),
    orders = mongoose.model("orders"),
    advertisement = mongoose.model("advertisement"),
    responseModule = require("../../../../config/response"),
    commonLib = require("../../globals/global.library"),
    userHelper = require("./helpers/user_accounts.helper"),
    logController = require("../../logger/controller/logging.controller"),
    passport = require("passport"),
    webBanner = mongoose.model("webBanner");

/* ****************************************************** Add Address *****************************************************************/
let addAddress = (req, res, next) => {
    const userId = _.trim(req.user._id),
        description = _.trim(req.body.description),
        lat = req.body.lat || 0,
        long = req.body.long || 0,
        city = req.body.city,
        country = req.body.country,
        fullName = req.body.fullName || "",
        phoneNumber = req.body.phoneNumber || "",
        postalCode = req.body.postalCode || "";

    return commonLib.findCity(lat, long, (err, cityFound) => {
        let updateObj = {
            description: description,
            location: {
                type: "Point",
                coordinates: [long, lat]
            },
            postalCode: postalCode,
            city: city,
            country: country,
            fullName: fullName,
            phoneNumber: phoneNumber,
        };
        if (err) {
            return next({
                msgCode: 30035
            });
        } else {
            // if (cityFound) {
            return accounts
                .findOne({
                    _id: userId
                }, {
                    "userData.addresses": 1
                })
                .then((accountFound) => {
                    if (!accountFound) {
                        throw {
                            msgCode: 30005
                        };
                    }

                    if (!accountFound.userData) {
                        throw {
                            msgCode: 30005
                        };
                    }

                    if (accountFound.userData.addresses) {
                        if (accountFound.userData.addresses.length >= 10) {
                            throw {
                                msgCode: 30004
                            };
                        }
                        if (accountFound.userData.addresses.length === 0) {
                            updateObj.isSelected = true;
                        }
                        if (accountFound.userData.addresses.length) {
                            accountFound.userData.addresses.find((address) => {
                                if (address.location) {
                                    if (address.location.coordinates) {
                                        if (
                                            address.location.coordinates[0] == long &&
                                            address.location.coordinates[1] == lat
                                        ) {
                                            throw {
                                                msgCode: 30006
                                            };
                                        }
                                    }
                                }
                            });
                        }
                    }

                    return accounts.findOneAndUpdate({
                        _id: userId
                    }, {
                        $push: {
                            "userData.addresses": updateObj,
                        },
                    }, {
                        new: true
                    });
                })
                .then((result) => {
                    let addresses = [];
                    if (result) {
                        if (result.userData) {
                            if (result.userData.addresses.length) {
                                result.userData.addresses.forEach((address) => {
                                    addresses.push({
                                        _id: address._id,
                                        description: address.description,
                                        city: address.city,
                                        country: address.country || "",
                                        postalCode: address.postalCode,
                                        fullName: address.fullName || "",
                                        phoneNumber: address.phoneNumber || "",
                                        lat: address.location.coordinates[0],
                                        long: address.location.coordinates[1],
                                        isSelected: address.isSelected || false,
                                    });
                                });
                            }
                        }
                    }

                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Address is added successfully.",
                        data: {
                            addresses,
                        },
                    });
                })
                .catch((err) => {
                    return next({
                        msgCode: err.msgCode || 30005
                    });
                });
            // } else {
            //     return next({ msgCode: 30036 });
            // }
        }
    });
};

/* ****************************************************** Fetch Address *****************************************************************/
let fetchAddresses = (req, res, next) => {
    let result = req.user,
        addresses = [];
    if (result) {
        if (result.userData) {
            if (result.userData.addresses.length) {
                result.userData.addresses.forEach((address) => {
                    addresses.push({
                        _id: address._id,
                        description: address.description,
                        city: address.city,
                        country: address.country || "",
                        fullName: address.fullName || "",
                        phoneNumber: address.phoneNumber || "",
                        postalCode: address.postalCode,
                        lat: address.location.coordinates[1],
                        long: address.location.coordinates[0],
                        isSelected: address.isSelected,
                    });
                });
            }
        }
    }

    return responseModule.successResponse(res, {
        success: 1,
        message: "Address is added successfully.",
        data: {
            addresses,
        },
    });
};

/** ********************************************************** Set Adress as Default Method *******************************************/
let setAddressAsDefault = async (req, res, next) => {
    try {
        let addressId = _.trim(req.body.addressId),
            setAsDefault = await accounts.findOneAndUpdate({
                _id: req.user._id,
                "userData.addresses._id": addressId,
            }, {
                $set: {
                    "userData.addresses.$.isSelected": true
                }
            }, {
                new: true
            }),
            addressIds = [];

        if (!setAsDefault) {
            return next({
                msgCode: 30054
            });
        }
        let result = setAsDefault,
            addresses = [];
        if (result) {
            if (result.userData) {
                if (result.userData.addresses.length) {
                    result.userData.addresses.forEach((address) => {
                        addressIds.push(address);
                    });
                }
            }
        }
        if (addressIds && addressIds.length) {
            addressIds.forEach((element) => {
                if (element._id.toString() === addressId.toString()) {
                    element.isSelected = true;
                    addresses.push({
                        _id: element._id,
                        description: element.description,
                        city: element.city,
                        country: element.country || "",
                        fullName: element.fullName || "",
                        phoneNumber: element.phoneNumber || "",
                        postalCode: element.postalCode,
                        lat: element.location.coordinates[1],
                        long: element.location.coordinates[0],
                        isSelected: true,
                    });
                } else {
                    element.isSelected = false;
                    addresses.push({
                        _id: element._id,
                        description: element.description,
                        city: element.city,
                        country: element.country || "",
                        fullName: element.fullName || "",
                        phoneNumber: element.phoneNumber || "",
                        postalCode: element.postalCode,
                        lat: element.location.coordinates[1],
                        long: element.location.coordinates[0],
                        isSelected: false,
                    });
                }
            });
        }
        await accounts.findOneAndUpdate({
            _id: req.user._id
        }, {
            $set: {
                "userData.addresses": addressIds
            }
        });
        return responseModule.successResponse(res, {
            success: 1,
            message: "Address is default successfully.",
            data: {
                addresses,
            },
        });
    } catch (err) {
        return next({
            msgCode: 30054
        });
    }
};

/* ****************************************************** Edit Address *****************************************************************/
let editAddress = (req, res, next) => {
    const userId = _.trim(req.user._id),
        addressId = req.body.addressId,
        description = _.trim(req.body.description),
        lat = req.body.lat || 0,
        long = req.body.long || 0,
        city = req.body.city,
        country = req.body.country,
        fullName = req.body.fullName || "",
        phoneNumber = req.body.phoneNumber || "",
        postalCode = req.body.postalCode;

    // return commonLib.findCity(lat, long, (err, cityFound) => {
    //     if (err) {
    //         return next({ msgCode: 30035 });
    //     } else {
    //         if (cityFound) {
    return accounts
        .findOne({
            _id: userId
        }, {
            "userData.addresses": 1
        })
        .then((accountFound) => {
            if (!accountFound) {
                throw {
                    msgCode: 30008
                };
            }

            if (!accountFound.userData) {
                throw {
                    msgCode: 30008
                };
            }

            if (accountFound.userData.addresses) {
                if (accountFound.userData.addresses.length >= 10) {
                    throw {
                        msgCode: 30004
                    };
                }
                // if (accountFound.userData.addresses.length) {
                //     accountFound.userData.addresses.find(address => {
                //         if (address.location) {
                //             if (address.location.coordinates) {
                //                 if (address.location.coordinates[0] == long && address.location.coordinates[1] == lat) {
                //                     throw { msgCode: 30006 };
                //                 }
                //             }
                //         }
                //     });
                // }
            }

            return accounts.findOneAndUpdate({
                _id: userId,
                "userData.addresses._id": addressId
            }, {
                $set: {
                    "userData.addresses.$.description": description,
                    "userData.addresses.$.location": {
                        type: "Point",
                        coordinates: [long, lat],
                    },
                    "userData.addresses.$.city": city,
                    "userData.addresses.$.country": country,
                    "userData.addresses.$.fullName": fullName,
                    "userData.addresses.$.phoneNumber": phoneNumber,
                    "userData.addresses.$.postalCode": postalCode,
                },
            }, {
                new: true
            });
        })
        .then((result) => {
            let addresses = [];
            if (result) {
                if (result.userData) {
                    if (result.userData.addresses.length) {
                        result.userData.addresses.forEach((address) => {
                            addresses.push({
                                _id: address._id,
                                description: address.description,
                                city: address.city,
                                country: address.country,
                                fullName: address.fullName,
                                phoneNumber: address.phoneNumber,
                                postalCode: address.postalCode,
                                lat: address.location.coordinates[1],
                                long: address.location.coordinates[0],
                            });
                        });
                    }
                }
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: "Address is edited successfully.",
                data: {
                    addresses,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: err.msgCode || 30008
            });
        });
    // } else {
    //     return next({ msgCode: 30036 });
    // }
    // }
    // });
};

/* ****************************************************** Delete Address *****************************************************************/
let deleteAddress = (req, res, next) => {
    const userId = _.trim(req.user._id),
        addressId = req.body.addressId;

    return accounts
        .findOneAndUpdate({
            _id: userId
        }, {
            $pull: {
                "userData.addresses": {
                    _id: addressId
                }
            }
        }, {
            new: true
        })
        .then((result) => {
            let addresses = [];
            if (result) {
                if (result.userData) {
                    if (result.userData.addresses.length) {
                        result.userData.addresses.forEach((address) => {
                            addresses.push({
                                _id: address._id,
                                description: address.description,
                                city: address.city,
                                postalCode: address.postalCode,
                                lat: address.location.coordinates[1],
                                long: address.location.coordinates[0],
                            });
                        });
                    }
                }
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: "Address is deleted successfully.",
                data: {
                    addresses,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: err.msgCode || 30009
            });
        });
};

/* ****************************************************** Facebook Login *********************************************************/
let facebookLogIn = (req, res, next) => {
    try {
        passport.authenticate(
            "facebook-token", {
            scope: ["email"]
        },
            (err, user, info) => {
                if (err) {
                    logController.createLog(
                        "error",
                        "high",
                        "Error in facebook login",
                        "user",
                        "", {
                        err
                    },
                        req.clientIp
                    );
                    return next({
                        msgCode: 30011
                    });
                }
                if (!user) {
                    return next(info);
                }

                req.logIn(user, (err) => {
                    if (err) {
                        logController.createLog(
                            "error",
                            "high",
                            "Error in facebook login",
                            "user",
                            "", {
                            err
                        },
                            req.clientIp
                        );
                        return next({
                            msgCode: 20024
                        });
                    }
                    return next();
                });
            }
        )(req, res, next);
    } catch (err) {
        console.log(err);
        logController.createLog(
            "error",
            "high",
            "Error in facebook login",
            "user",
            "", {
            err
        },
            req.clientIp
        );
        return next({
            msgCode: 30011
        });
    }
};

let loginSuccessResponse = (req, res, next) => {
    logController.createLog(
        "info",
        "normal",
        req.user.email + " has logged in successfully",
        req.body.userType,
        "", {},
        req.clientIp
    );

    responseModule.successResponse(res, {
        success: 1,
        message: "Login successfull.",
        data: commonLib.generateAccountResponse(req.user, req.body.userType) || {},
    });
};

/** ***************************************************** Update Email and Password *****************************************/
let updateEmailAndPassword = (req, res, next) => {
    let password = req.body.newPassword,
        userType = req.body.userType,
        updatedObj = {};

    return commonLib.saltPassword(password, (err, maskedPassword) => {
        if (maskedPassword) {
            if (userType === "user") {
                updatedObj = {
                    "userData.password": maskedPassword.password,
                    "userData.salt": maskedPassword.salt,
                    "userData.facebookPasswordUpdate": false,
                };
                if (req.body.email) {
                    updatedObj.email = req.body.email;
                    Object.assign(updatedObj, {
                        "userData.facebookEmailUpdate": false,
                    });
                }
            }
            return accounts
                .findOneAndUpdate({
                    "userData.facebookId": req.body.facebookId
                },
                    updatedObj, {
                    new: true
                }
                )
                .then((updatedUser) => {
                    if (!updatedUser) {
                        logController.createLog(
                            "error",
                            "high",
                            "Error in updating password after facebook login.",
                            "user",
                            "", {
                            err
                        },
                            req.clientIp
                        );
                        return next({
                            msgCode: 30016
                        });
                    }
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Email/Password updated successfully.",
                        data: {},
                    });
                })
                .catch((err) => {
                    return next({
                        msgCode: 30016
                    });
                });
        } else {
            return next({
                msgCode: 30016
            });
        }
    });
};

/* **************************************************** Fetch Cities List *************************************************************/

let getCitiesList = (req, res, next) => {
    const offset = parseInt(_.trim(req.query.offset)) || 0,
        limit = parseInt(_.trim(req.query.limit)) || 10;
    let citiesCount = 0;

    return cities
        .count({})
        .then((totalCities) => {
            citiesCount = totalCities;
            return cities
                .find({}, {
                    _id: 1,
                    name: 1,
                    zeroPointLocation: 1,
                })
                .skip(offset)
                .limit(limit)
                .sort({
                    name: 1
                })
                .lean();
        })
        .then((citiesFound) => {
            citiesFound.forEach((cityFound) => {
                cityFound.lat = cityFound.zeroPointLocation.coordinates[1];
                cityFound.long = cityFound.zeroPointLocation.coordinates[0];
                delete cityFound.zeroPointLocation;
            });
            return responseModule.successResponse(res, {
                success: 1,
                message: "Cities list fetched successfully.",
                data: {
                    citiesCount,
                    citiesFound,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: 30017
            });
        });
};

/* ************************************************ Fetch Merchant Types *************************************************************/
let getMerchantTypes = async (req, res, next) => {
    const lat = req.body.lat,
        long = req.body.long,
        offset = parseInt(_.trim(req.query.offset)) || 0,
        limit = parseInt(_.trim(req.query.limit)) || 10;

    let citiesCount = 0,
        filter = {
            isArchive: false,
            $or: [{
                areaCoordinatesPolygon: {
                    $geoIntersects: {
                        $geometry: {
                            type: "Point",
                            coordinates: [long, lat],
                        },
                    },
                },
            },
            {
                areaCoordinatesMultiPolygon: {
                    $geoIntersects: {
                        $geometry: {
                            type: "Point",
                            coordinates: [long, lat],
                        },
                    },
                },
            },
            ],
        };

    let settingsObj = await settings.findOne();

    return cities
        .findOne(filter)
        .then(async (cityFound) => {
            if (!cityFound) {
                return cities
                    .count({})
                    .then((totalCities) => {
                        citiesCount = totalCities;
                        return cities
                            .find({
                                isArchive: false
                            }, {
                                _id: 1,
                                name: 1,
                                zeroPointLocation: 1,
                            })
                            .skip(offset)
                            .limit(limit)
                            .sort({
                                name: 1
                            })
                            .lean();
                    })
                    .then((citiesFound) => {
                        citiesFound.forEach((cityFound) => {
                            cityFound.lat = cityFound.zeroPointLocation.coordinates[1];
                            cityFound.long = cityFound.zeroPointLocation.coordinates[0];
                            delete cityFound.zeroPointLocation;
                        });

                        return responseModule.errorResponseWithData(
                            req,
                            res,
                            200,
                            1, {
                            msgCode: 30019
                        }, {
                            isCityExist: false,
                            citiesCount,
                            citiesFound,
                        }
                        );
                    });
            }

            let filter = {
                isMerchant: true,
                "merchantData.currentLocation": {
                    $near: {
                        $geometry: {
                            type: "Point",
                            coordinates: [long, lat]
                        },
                        $minDistance: 0,
                        $maxDistance: settingsObj.nearByRadiusInKm * 1000 * 1.25,
                    },
                },
                "merchantData.productsLinked": {
                    $gt: 0
                },
                "merchantData.isAdminVerified": true,
                "merchantData.isBlocked": false,
            };

            let merchantData = await accounts.find(filter, {
                _id: 1
            }),
                merchantIds = _.map(merchantData, "_id");

            return accounts
                .aggregate([{
                    $match: {
                        _id: {
                            $in: merchantIds
                        }
                    }
                },
                {
                    $group: {
                        _id: "$merchantData.merchantTypeId"
                    }
                },
                {
                    $lookup: {
                        from: "merchanttypes",
                        localField: "_id",
                        foreignField: "_id",
                        as: "merchantDetails",
                    },
                },
                {
                    $unwind: "$merchantDetails"
                },
                {
                    $match: {
                        "merchantDetails.isArchive": false
                    }
                },
                {
                    $sort: {
                        "merchantDetails.order": 1
                    }
                },
                {
                    $project: {
                        _id: 0,
                        merchantTypeId: "$merchantDetails._id",
                        name: "$merchantDetails.name",
                        image: "$merchantDetails.image",
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalRecords: {
                            $sum: 1
                        },
                        results: {
                            $push: "$$ROOT"
                        },
                    },
                },
                {
                    $project: {
                        totalRecords: 1,
                        results: {
                            $slice: ["$results", offset, limit]
                        },
                    },
                },
                ])
                .then((merchantTypes) => {
                    console.log(merchantTypes);
                    console.log("********");
                    let merchantTypesArr = [],
                        merchantTypesCount = 0;
                    if (merchantTypes && merchantTypes.length) {
                        merchantTypesArr = merchantTypes[0].results;
                        merchantTypesCount = merchantTypes[0].totalRecords;
                    }
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Merchant types list fetched successfully.",
                        data: {
                            isCityExist: true,
                            merchantTypesCount,
                            merchantTypes: merchantTypesArr,
                        },
                    });
                });
        })
        .catch((err) => {
            console.log(err);
            return next({
                msgCode: 30018
            });
        });
};

/* ************************************************ Fetch Merchant Listing For Web *************************************************************/
let getMerchantTypesListing = async (req, res, next) => {
    try {
        const lat = req.body.lat || 0,
            long = req.body.long || 0,
            searchMerchantName = req.body.merchantName || "";

        let citiesCount = 0,
            filter = {
                isArchive: false,
                $or: [{
                    areaCoordinatesPolygon: {
                        $geoIntersects: {
                            $geometry: {
                                type: "Point",
                                coordinates: [long, lat],
                            },
                        },
                    },
                },
                {
                    areaCoordinatesMultiPolygon: {
                        $geoIntersects: {
                            $geometry: {
                                type: "Point",
                                coordinates: [long, lat],
                            },
                        },
                    },
                },
                ],
            };

        let settingsObj = await settings.findOne({});

        let cityFound = await cities.findOne(filter).lean();

        if (!cityFound) {
            let totalCities = await cities.count({});
            citiesCount = totalCities;
            let citiesFound = await cities
                .find({
                    isArchive: false
                }, {
                    _id: 1,
                    name: 1,
                    zeroPointLocation: 1,
                })
                .sort({
                    name: 1
                })
                .lean();
            citiesFound.forEach((cityFound) => {
                cityFound.lat = cityFound.zeroPointLocation.coordinates[1];
                cityFound.long = cityFound.zeroPointLocation.coordinates[0];
                delete cityFound.zeroPointLocation;
            });
            return responseModule.errorResponseWithData(
                req,
                res,
                200,
                1, {
                msgCode: 30019
            }, {
                isCityExist: false,
                citiesCount,
                citiesFound,
            }
            );
        }

        let filterObj = {
            isMerchant: true,
            "merchantData.currentLocation": {
                $near: {
                    $geometry: {
                        type: "Point",
                        coordinates: [long, lat]
                    },
                    $minDistance: 0,
                    $maxDistance: settingsObj.nearByRadiusInKm * 1000 * 1.25,
                },
            },
            "merchantData.productsLinked": {
                $gt: 0
            },
            "merchantData.isAdminVerified": true,
            "merchantData.isBlocked": false,
        };

        let merchantData = await accounts.find(filterObj, {
            _id: 1
        }),
            merchantIds = _.map(merchantData, "_id"),
            merchantTypes = await accounts.aggregate([{
                $match: {
                    _id: {
                        $in: merchantIds
                    }
                }
            },
            {
                $group: {
                    _id: "$merchantData.merchantTypeId"
                }
            },
            {
                $lookup: {
                    from: "merchanttypes",
                    localField: "_id",
                    foreignField: "_id",
                    as: "merchantDetails",
                },
            },
            {
                $unwind: "$merchantDetails"
            },
            {
                $match: {
                    "merchantDetails.isArchive": false
                }
            },
            {
                $sort: {
                    "merchantDetails.order": 1
                }
            },
            {
                $project: {
                    _id: 0,
                    merchantTypeId: "$merchantDetails._id",
                    name: "$merchantDetails.name",
                    image: "$merchantDetails.image",
                    alias: "$merchantDetails.alias",
                },
            },
            {
                $group: {
                    _id: null,
                    totalRecords: {
                        $sum: 1
                    },
                    results: {
                        $push: "$$ROOT"
                    },
                },
            },
            {
                $project: {
                    totalRecords: 1,
                    results: "$results"
                }
            },
            ]);
        let merchantTypesArr = [],
            // merchantTypesCount = 0,
            merchantTypesIds = [];
        if (merchantTypes && merchantTypes.length) {
            merchantTypesArr = merchantTypes[0].results;
            // merchantTypesCount = merchantTypes[0].totalRecords;
        }
        if (merchantTypesArr && merchantTypesArr.length) {
            merchantTypesArr.forEach((element) => {
                merchantTypesIds.push(element.merchantTypeId);
            });
        }
        let nearMerchant = await userHelper.fetchMerchantsListing(
            searchMerchantName,
            lat,
            long,
            cityFound._id,
            merchantTypesIds,
            [],
            0,
            1000
        ),
            promotionsFound = await promotions.aggregate([{
                $match: {
                    status: 1,
                    type: 1,
                    startDate: {
                        $lte: moment().unix()
                    },
                    endDate: {
                        $gte: moment().unix()
                    },
                },
            },
            {
                $lookup: {
                    from: "accounts",
                    localField: "merchant",
                    foreignField: "_id",
                    as: "merchantDetails",
                },
            },
            {
                $unwind: "$merchantDetails"
            },
            {
                $match: {
                    "merchantDetails.merchantData.cityId": cityFound._id,
                },
            },
            {
                $project: {
                    _id: 1,
                    image: 1,
                    type: 1,
                    url: 1,
                },
            },
            ]),
            adminPromotionsFound = await promotions.aggregate([{
                $match: {
                    status: 1,
                    type: 2,
                    startDate: {
                        $lte: moment().unix()
                    },
                    endDate: {
                        $gte: moment().unix()
                    },
                    cityIds: {
                        $in: [cityFound._id]
                    },
                    // merchantTypeIds: { $in: [mongoose.Types.ObjectId(element.merchantTypeId)] }
                },
            },
            {
                $project: {
                    _id: 1,
                    image: 1,
                    type: 1,
                    url: 1,
                },
            },
            ]);
        Array.prototype.push.apply(promotionsFound, adminPromotionsFound);

        if (merchantTypesArr && merchantTypesArr.length) {
            // let merchantsArray = [];
            merchantTypesArr.forEach((element) => {
                let findMerchents = nearMerchant.merchantsFound.filter((data) => {
                    return (
                        data.merchantTypeId.toString() === element.merchantTypeId.toString()
                    );
                });
                if (findMerchents && findMerchents.length) {
                    element.merchants = findMerchents;
                }
            });
        }
        merchantTypesArr = merchantTypesArr.filter((data) => {
            return data.merchants && data.merchants.length > 0;
        });

        return responseModule.successResponse(res, {
            success: 1,
            message: "Merchants list fetched successfully.",
            data: {
                isCityExist: true,
                promotionsFound,
                merchantTypesArr,
            },
        });
    } catch (err) {
        console.log(err);
        return next({
            msgCode: 30056
        });
    }
};

/* **************************************************** Fetch Merchants *************************************************************/
let getMerchantsList = async (req, res, next) => {
    try {
        const lat =
            req.body.lat > 0 && !isNaN(req.body.lat) ? req.body.lat : 30.3753,
            long =
                req.body.long > 0 && !isNaN(req.body.long) ? req.body.long : 69.3451,
            // merchantTypeId = req.body.merchantTypeId,
            searchMerchantName = req.body.merchantName || "",
            offset = parseInt(_.trim(req.body.offset)) || 0,
            limit = parseInt(_.trim(req.body.limit)) || 10;

        // let citiesCount = 0,
        //     filter = {
        //         isArchive: false,
        //         $or: [{
        //                 'areaCoordinatesPolygon': {
        //                     $geoIntersects: {
        //                         $geometry: {
        //                             'type': 'Point',
        //                             'coordinates': [long, lat]
        //                         }
        //                     }
        //                 }
        //             },
        //             {
        //                 'areaCoordinatesMultiPolygon': {
        //                     $geoIntersects: {
        //                         $geometry: {
        //                             'type': 'Point',
        //                             'coordinates': [long, lat]
        //                         }
        //                     }
        //                 }
        //             }
        //         ]
        //     };

        // let cityFound = await cities.findOne(filter);

        // if (!cityFound) {

        //     citiesCount = await cities.count({});

        //     let citiesFound = await cities.find({ isArchive: false }, {
        //         _id: 1,
        //         name: 1,
        //         zeroPointLocation: 1
        //     }).skip(offset).limit(limit).sort({ name: 1 }).lean();

        //     citiesFound.forEach(cityFound => {
        //         cityFound.lat = cityFound.zeroPointLocation.coordinates[1];
        //         cityFound.long = cityFound.zeroPointLocation.coordinates[0];
        //         delete cityFound.zeroPointLocation;
        //     });

        //     let allMerchant = await userHelper.fetchMerchantsListing(searchMerchantName, lat, long, '', [], offset, limit, 1);

        //     return responseModule.errorResponseWithData(req, res, 200, 1, { msgCode: 30019 }, {
        //         isCityExist: false,
        //         citiesCount,
        //         citiesFound,
        //         merchants: allMerchant
        //     });
        // }

        let near = await userHelper.fetchMerchantsListing(
            searchMerchantName,
            lat,
            long,
            "",
            [],
            0,
            10
        );

        let nearMerchantsIds = [];

        console.log("near.merchantsFound.length", near.merchantsFound.length);
        if (near.merchantsFound.length && lat && long) {
            nearMerchantsIds = near.merchantsFound.map(
                (nearMerchant) => nearMerchant._id
            );
        }

        let other = await userHelper.fetchMerchantsListing(
            searchMerchantName,
            lat,
            long,
            "",
            nearMerchantsIds,
            offset,
            limit,
            1
        );

        let promotionsFound = await promotions.aggregate([{
            $match: {
                status: 1,
                type: 1,
                startDate: {
                    $lte: moment().unix()
                },
                endDate: {
                    $gte: moment().unix()
                },
            },
        },
        {
            $lookup: {
                from: "accounts",
                localField: "merchant",
                foreignField: "_id",
                as: "merchantDetails",
            },
        },
        {
            $unwind: "$merchantDetails"
        },
        // {
        //     $match: {
        //         'merchantDetails.merchantData.cityId': cityFound._id,
        //         // 'merchantDetails.merchantData.merchantTypeId': mongoose.Types.ObjectId(merchantTypeId)
        //     }
        // },
        {
            $project: {
                _id: 1,
                image: 1,
                type: 1,
                url: 1,
            },
        },
        ]),
            adminPromotionsFound = await promotions.aggregate([{
                $match: {
                    status: 1,
                    type: 2,
                    startDate: {
                        $lte: moment().unix()
                    },
                    endDate: {
                        $gte: moment().unix()
                    },
                    // cityIds: { $in: [cityFound._id] },
                    // merchantTypeIds: { $in: [mongoose.Types.ObjectId(merchantTypeId)] }
                },
            },
            {
                $project: {
                    _id: 1,
                    image: 1,
                    type: 1,
                    url: 1,
                },
            },
            ]);

        Array.prototype.push.apply(promotionsFound, adminPromotionsFound);

        if ((!lat && !long) || !near.merchantsFound.length) {
            let allMerchant = await userHelper.fetchMerchantsListing(
                searchMerchantName,
                lat,
                long,
                "",
                [],
                offset,
                limit,
                1
            );

            return responseModule.errorResponseWithData(
                req,
                res,
                200,
                1, {
                msgCode: 30019
            }, {
                isMerchantExist: false,
                nearMerchantsFound: [],
                otherMerchantsFound: allMerchant.merchantsFound || [],
                otherMerchantsCount: allMerchant.merchantsCount,
            }
            );
        }

        return responseModule.successResponse(res, {
            success: 1,
            message: "Merchants list fetched successfully.",
            data: {
                isMerchantExist: true,
                promotionsFound,
                nearMerchantsFound: !lat && !long ? [] : near.merchantsFound || [],
                otherMerchantsFound: other.merchantsFound || [],
                otherMerchantsCount: other.merchantsCount,
            },
        });
    } catch (err) {
        console.log(err);
        return next({
            msgCode: 30021
        });
    }
};

let getAllMerchantsList = async (req, res, next) => {
    try {
        const lat = req.body.lat || 0,
            long = req.body.long || 0,
            // merchantTypeId = req.body.merchantTypeId,
            searchMerchantName = req.body.merchantName || "";

        // let citiesCount = 0,
        //     filter = {
        //         isArchive: false,
        //         $or: [{
        //                 'areaCoordinatesPolygon': {
        //                     $geoIntersects: {
        //                         $geometry: {
        //                             'type': 'Point',
        //                             'coordinates': [long, lat]
        //                         }
        //                     }
        //                 }
        //             },
        //             {
        //                 'areaCoordinatesMultiPolygon': {
        //                     $geoIntersects: {
        //                         $geometry: {
        //                             'type': 'Point',
        //                             'coordinates': [long, lat]
        //                         }
        //                     }
        //                 }
        //             }
        //         ]
        //     };

        // let cityFound = await cities.findOne(filter);

        // if (!cityFound) {

        //     citiesCount = await cities.count({});

        //     let citiesFound = await cities.find({ isArchive: false }, {
        //         _id: 1,
        //         name: 1,
        //         zeroPointLocation: 1
        //     }).skip(offset).limit(limit).sort({ name: 1 }).lean();

        //     citiesFound.forEach(cityFound => {
        //         cityFound.lat = cityFound.zeroPointLocation.coordinates[1];
        //         cityFound.long = cityFound.zeroPointLocation.coordinates[0];
        //         delete cityFound.zeroPointLocation;
        //     });

        //     let allMerchant = await userHelper.fetchMerchantsListing(searchMerchantName, lat, long, '', [], offset, limit, 1);

        //     return responseModule.errorResponseWithData(req, res, 200, 1, { msgCode: 30019 }, {
        //         isCityExist: false,
        //         citiesCount,
        //         citiesFound,
        //         merchants: allMerchant
        //     });
        // }

        let near = await userHelper.fetchMerchantsListing(
            searchMerchantName,
            lat,
            long,
            "",
            [],
            0,
            10
        );

        req.merchantsFound = near.merchantsFound;

        return next();

        // return responseModule.successResponse(res, {
        //     success: 1,
        //     message: 'Merchants list fetched successfully.',
        //     data: {
        //         isMerchantExist: near.merchantsFound.length ? true : false,

        //     }
        // });
    } catch (err) {
        console.log(err);
        return next({
            msgCode: 30021
        });
    }
};

/* **************************************************** Fetch Merchant Details ********************************************************/
let getMerchantDetails = async (req, res, next) => {

    console.log(1111111)
    console.log(1111111)
    console.log(1111111)
    console.log(1111111)
    console.log(1111111)
    console.log(1111111)
    console.log(1111111)
    let merchantId =
        req.merchantsFound && req.merchantsFound.length ?
            req.merchantsFound[0]._id :
            req.params.merchantId,
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 5,
        searchProductName = req.query.productName || "",
        timeZone = _.trim(req.query.timeZone) || "Europe/London",
        weekDay = req.query.weekDay || "";

    if (limit === 5 && searchProductName) {
        limit = 40;
    }

    if (!req.params.merchantId && !req.merchantsFound.length) {
        return responseModule.successResponse(res, {
            success: 1,
            message: "Merchant details fetched successfully.",
            data: {
                merchantDetails: {},
                isMerchantExist: false,
                promotionalProducts: [],
                popularProducts: [],
                categories: [],
            },
        });
    }

    accounts
        .findOne({
            _id: merchantId
        }, {
            isMerchant: 1,
            "merchantData.name": 1,
            "merchantData.avgRating": 1,
            "merchantData.reviewsCount": 1,
            "merchantData.image": 1,
            "merchantData.phoneNumber": 1,
            "merchantData.endHours": 1,
            "merchantData.endMinutes": 1,
            "merchantData.timings": 1,
            "merchantData.logoImage": 1,
            "merchantData.merchantTypeId": 1,
            "merchantData.address": 1,
            "merchantData.alias": 1,
            "merchantData.isAllowPreOrder": 1,
            "merchantData.isMerchantClosed": 1,
        })
        .populate({
            path: "merchantData.merchantTypeId",
            model: "merchantTypes"
        })
        .lean()
        .then((account) => {
            if (!account || !account.isMerchant) {
                return next({
                    msgCode: 30022
                });
            }

            if (!account.merchantData) {
                return next({
                    msgCode: 20028
                });
            }

            let popularProducts = [],
                categoriesArr = [],
                promotionalProducts = [];

            asyncLib.parallel(
                [
                    (promotionalProductsCb) => {
                        if (offset === 0) {
                            let filter = {
                                //     merchant: merchantId,
                                status: 1,
                                startDate: {
                                    $lte: moment().unix()
                                },
                                endDate: {
                                    $gte: moment().unix()
                                }

                            };

                            return promotions
                                .find(filter)
                                .skip(0)
                                .limit(5)
                                .lean()
                                .then((promotionsFound) => {
                                    if (promotionsFound && promotionsFound.length) {
                                        let pFilter = {
                                            name: {
                                                $regex: searchProductName,
                                                $options: "i",
                                            },
                                            promotionId: promotionsFound.map((promotion) => {
                                                return promotion._id;
                                            }),
                                            merchant: merchantId,
                                            stockAvailable: {
                                                $gt: 0
                                            }
                                        };

                                        return products
                                            .find(pFilter, {
                                                name: 1,
                                                price: 1,
                                                discountedPrice: 1,
                                                promotionalPrice: 1,
                                                image: 1,
                                                description: 1,
                                                stockAvailable: 1,
                                                order: 1,
                                                stockSold: 1
                                            })
                                            .sort({
                                                order: -1,
                                                stockSold: -1
                                            })
                                            .skip(offset)
                                            .limit(limit)
                                            .lean()
                                            .then((promotionalProductsFound) => {
                                                console.log("productsFd", promotionalProductsFound);
                                                if (
                                                    promotionalProductsFound &&
                                                    promotionalProductsFound.length
                                                ) {
                                                    promotionalProductsFound.forEach((product) => {
                                                        product.price = product.price || 0;
                                                        product.discountedPrice =
                                                            product.discountedPrice || 0;
                                                        product.stockAvailable =
                                                            product.stockAvailable || 0;
                                                        product.promotionalPrice =
                                                            product.promotionalPrice || 0;
                                                        product.image =
                                                            (typeof product.image === "string" ?
                                                                product.image :
                                                                product.image[0]) || "";
                                                        product.description = product.description || "";
                                                        product.isStockAvailable =
                                                            product && product.stockAvailable > 0 ?
                                                                true :
                                                                false;
                                                    });

                                                    promotionalProducts = promotionalProductsFound;
                                                    return promotionalProductsCb();
                                                } else {
                                                    return promotionalProductsCb();
                                                }
                                            })
                                            .catch((err) => {
                                                return promotionalProductsCb({
                                                    msgCode: 30023
                                                });
                                            });
                                    } else {
                                        return promotionalProductsCb();
                                    }
                                })
                                .catch((err) => {
                                    return promotionalProductsCb({
                                        msgCode: 30023
                                    });
                                });
                        } else {
                            return promotionalProductsCb();
                        }
                    },
                    (popularProductsCb) => {
                        if (offset === 0) {
                            let filter = {
                                merchant: merchantId,
                                isArchive: false,
                                stockSold: { $gt: 0 },
                                stockAvailable: { $ne: 0 },
                                name: {
                                    $regex: searchProductName,
                                    $options: "i",
                                },
                                stockAvailable: {
                                    $gt: 0
                                }
                            };
                            return products
                                .find(filter, {
                                    name: 1,
                                    price: 1,
                                    discountedPrice: 1,
                                    promotionalPrice: 1,
                                    image: 1,
                                    stockAvailable: 1,
                                    order: 1,
                                    stockSold: 1
                                })
                                .sort({
                                    order: -1,
                                    stockSold: -1
                                })
                                .skip(0)
                                .limit(5)
                                .lean()
                                .then((popularProductsFound) => {
                                    if (popularProductsFound && popularProductsFound.length) {
                                        popularProductsFound.forEach((element) => {
                                            element.image =
                                                typeof element.image === "string" ?
                                                    element.image :
                                                    element.image[0];
                                            element.isStockAvailable =
                                                element && element.stockAvailable > 0 ? true : false;
                                        });
                                        popularProducts = popularProductsFound;
                                    }
                                    return popularProductsCb();
                                })
                                .catch((err) => {
                                    return popularProductsCb({
                                        msgCode: 30023
                                    });
                                });
                        } else {
                            return popularProductsCb();
                        }
                    },
                    (categoriesCb) => {

                        let categoriesFilter;

                        if (searchProductName != "") {
                            categoriesFilter = {
                                merchant: merchantId,
                                productsLinked: {
                                    $gt: 0
                                },
                                isArchive: false,
                                isParentCategory: false
                            };
                        }
                        else {
                            categoriesFilter = {
                                merchant: merchantId,

                            };
                        }
                        return categories
                            .find(categoriesFilter)
                            .sort({
                                position: -1,
                                productsLinked: -1
                            })
                            .skip(offset)
                            .limit(limit)
                            .lean()
                            .then((categoriesFound) => {
                                if (categoriesFound.length) {
                                    let productsFilter = {
                                        merchant: mongoose.Types.ObjectId(merchantId),
                                        category: {
                                            $in: categoriesFound.map((category) => category._id),
                                        },
                                        isArchive: false,
                                        name: {
                                            $regex: searchProductName,
                                            $options: "i",
                                        },
                                    };
                                    // console.log('product', productsFilter);
                                    return products
                                        .aggregate([{
                                            $match: productsFilter
                                        },
                                        {
                                            $lookup: {
                                                from: "categories",
                                                localField: "category",
                                                foreignField: "_id",
                                                as: "categoryDetails",
                                            },
                                        },
                                        {
                                            $unwind: "$categoryDetails",
                                        },
                                        {
                                            $group: {
                                                _id: "$category",
                                                name: {
                                                    $first: "$categoryDetails.name"
                                                },
                                                createdAt: {
                                                    $first: "$categoryDetails.createdAt"
                                                },
                                                products: {
                                                    $push: "$$ROOT"
                                                },
                                            },
                                        },
                                        {
                                            $sort: {
                                                createdAt: -1
                                            },
                                        },
                                        {
                                            $project: {
                                                name: 1,
                                                "products._id": 1,
                                                "products.name": 1,
                                                "products.image": 1,
                                                "products.price": 1,
                                                "products.discountedPrice": 1,
                                                "products.promotionalPrice": 1,
                                                "products.stockAvailable": 1,
                                            },
                                        },
                                        ])
                                        .then((productsFound) => {
                                            // console.log('products found', productsFound);
                                            if (productsFound && productsFound.length) {
                                                productsFound.forEach((category) => {
                                                    if (category.products && category.products.length) {
                                                        category.products.forEach((element) => {
                                                            element.image =
                                                                typeof element.image === "string" ?
                                                                    element.image :
                                                                    element.image[0];
                                                            element.isStockAvailable =
                                                                element && element.stockAvailable > 0 ?
                                                                    true :
                                                                    false;
                                                        });
                                                        if (category.products.length > limit) {
                                                            category.products = category.products.slice(0, limit);
                                                        }
                                                        // category.products.forEach(product => {
                                                        // 	product.price = product.price;
                                                        // 	product.discountedPrice = product.discountedPrice;
                                                        // });
                                                    }
                                                });
                                                if (searchProductName != "")
                                                    categoriesArr = productsFound;
                                                else
                                                    categoriesArr = categoriesFound;
                                            }

                                            return categoriesCb();
                                        });
                                } else {
                                    return categoriesCb();
                                }
                            })
                            .catch((err) => {
                                console.log(err);
                                return categoriesCb({
                                    msgCode: 30023
                                });
                            });
                    },
                ],
                (err) => {
                    if (err) {
                        return next(err);
                    } else {
                        let endTime = {
                            hour: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endHours : 0,
                            minutes: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endMinutes : 0,
                        },
                            startTime = {
                                hour: account.merchantData && account.merchantData.startHours ?
                                    account.merchantData.startHours : 0,
                                minutes: account.merchantData && account.merchantData.startMinutes ?
                                    account.merchantData.startMinutes : 0,
                            },
                            weekDayName = "",
                            isMerchantClose = false;
                        if (account.merchantData && account.merchantData.timings) {
                            let timings = account.merchantData.timings;
                            if (timings.customDaysFlag) {
                                if (timings.daysTiming) {
                                    let dayTimings = timings.daysTiming;
                                    let weekTime = _.find(dayTimings, (dayTime) => {
                                        return dayTime.day === weekDay && dayTime.enabled === true;
                                    });
                                    if (weekTime) {
                                        endTime.hour =
                                            weekTime.timings && weekTime.timings.closingHour ?
                                                weekTime.timings.closingHour :
                                                0;
                                        endTime.minutes =
                                            weekTime.timings && weekTime.timings.closingMin ?
                                                weekTime.timings.closingMin :
                                                0;

                                        startTime.hour =
                                            weekTime.timings && weekTime.timings.openingHour ?
                                                weekTime.timings.openingHour :
                                                0;
                                        startTime.minutes =
                                            weekTime.timings && weekTime.timings.openingMin ?
                                                weekTime.timings.openingMin :
                                                0;
                                        let currentDate = moment.utc().tz(timeZone);

                                        if (
                                            moment
                                                .utc({
                                                    hour: endTime.hour,
                                                    minutes: endTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() <
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0;
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    weekDayName =
                                                        weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                            weekdaysArray[i + 1].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        } else if (
                                            moment
                                                .utc({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() >
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0,
                                                getCurrentDay = moment().isoWeekday(),
                                                days = [
                                                    "Monday",
                                                    "Tuesday",
                                                    "Wednesday",
                                                    "Thursday",
                                                    "Friday",
                                                    "Saturday",
                                                    "Sunday",
                                                ];
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    if (days[getCurrentDay - 1] === weekDay) {
                                                        weekDayName =
                                                            "Today" +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a");
                                                        break;
                                                    } else {
                                                        weekDayName =
                                                            weekdaysArray[i] && weekdaysArray[i].day ?
                                                                weekdaysArray[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                // if (days[getCurrentDay - 1] === weekDay) {
                                                //     weekDayName = 'Today' + ' ' + moment({ hour: startTime.hour, minutes: startTime.minutes }).format('hh:mm a');
                                                //     // break;
                                                // } else {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                // break;
                                                // }
                                            }

                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        }
                                    } else {
                                        let dayTimings = timings.daysTiming,
                                            weekDayIndex = 0;
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        });
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                weekDayName =
                                                    weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                        weekdaysArray[i + 1].day +
                                                        " " +
                                                        moment({
                                                            hour: weekdaysArray[i + 1].timings
                                                                .openingHour,
                                                            minutes: weekdaysArray[i + 1].timings.openingMin,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: dayTimings[i].timings.openingHour,
                                                                minutes: dayTimings[i].timings.openingMin,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        isMerchantClose = true;
                                    }
                                }
                            } else {
                                endTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.closingHour ?
                                        timings.defaultTimings.closingHour :
                                        0;
                                endTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.closingMin ?
                                        timings.defaultTimings.closingMin :
                                        0;

                                startTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.openingHour ?
                                        timings.defaultTimings.openingHour :
                                        0;
                                startTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.openingMin ?
                                        timings.defaultTimings.openingMin :
                                        0;

                                let currentDate = moment.utc().tz(timeZone),
                                    weekDayIndex = 0,
                                    dayTimings = timings.daysTiming;

                                if (
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    });
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            weekDayName =
                                                weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                    weekdaysArray[i + 1].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    }),
                                        weekDayIndex = 0,
                                        getCurrentDay = moment().isoWeekday(),
                                        days = [
                                            "Monday",
                                            "Tuesday",
                                            "Wednesday",
                                            "Thursday",
                                            "Friday",
                                            "Saturday",
                                            "Sunday",
                                        ];
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            if (
                                                days[getCurrentDay - 1] === weekDay &&
                                                weekdaysArray[i].enabled === true
                                            ) {
                                                weekDayName =
                                                    "Today" +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a");
                                                break;
                                            } else {
                                                weekDayName =
                                                    weekdaysArray[i] && weekdaysArray[i].day ?
                                                        weekdaysArray[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix() &&
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let checkToday = _.find(dayTimings, (dayTime) => {
                                        return (
                                            dayTime.enabled === true &&
                                            req.query.weekDay &&
                                            dayTime.day == req.query.weekDay
                                        );
                                    });

                                    if (!checkToday) {
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        }),
                                            weekDayIndex = 0,
                                            getCurrentDay = moment().isoWeekday(),
                                            days = [
                                                "Monday",
                                                "Tuesday",
                                                "Wednesday",
                                                "Thursday",
                                                "Friday",
                                                "Saturday",
                                                "Sunday",
                                            ];
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                if (
                                                    days[getCurrentDay - 1] === weekDay &&
                                                    weekdaysArray[i].enabled === true
                                                ) {
                                                    weekDayName =
                                                        "Today" +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a");
                                                    break;
                                                } else {
                                                    weekDayName =
                                                        weekdaysArray[i] && weekdaysArray[i].day ?
                                                            weekdaysArray[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        isMerchantClose = true;
                                    }
                                }
                            }
                        }

                        let endTimeFormat = "Open";
                        if (
                            (endTime.hour > 0 || endTime.hour !== "") &&
                            (endTime.minutes > 0 || endTime.minutes !== "")
                        ) {
                            endTimeFormat =
                                "Order until " +
                                moment({
                                    hour: endTime.hour,
                                    minutes: endTime.minutes,
                                }).format("hh:mm A");
                        }

                        let isAllergic = false;

                        if (
                            account.merchantData &&
                            account.merchantData.merchantTypeId &&
                            account.merchantData.merchantTypeId.isAllergic
                        ) {
                            isAllergic = true;
                        }

                        if (
                            account.merchantData["isMerchantClosed"] === false &&
                            isMerchantClose === true &&
                            account.merchantData.isAllowPreOrder
                        ) {
                            endTimeFormat = "Pre-Order";
                        } else if (isMerchantClose) {
                            endTimeFormat = "Closed";
                        }


                        let finalMerchantResponse = {
                            _id: account._id,
                            name: account.merchantData.name,
                            bannerImages: req.bannerImages || [],
                            image: typeof account.merchantData.image === "string" ?
                                account.merchantData.image : account.merchantData.image[0],
                            phoneNumber: account.merchantData.phoneNumber || "",
                            isAllergic: false,
                            avgRating: account.merchantData.avgRating,
                            reviewsCount: account.merchantData.reviewsCount,
                            address: account.merchantData.address,
                            isPreOrder: false,
                            alias: account.merchantData.alias || "",
                            // isPreOrder: account.merchantData['isMerchantClosed'] === true ? false : (isMerchantClose === false ? false : account.merchantData.isAllowPreOrder || false),
                            // endTime: endTimeFormat,
                            endTime: "",
                            dialogeInfo: isMerchantClose ?
                                `This shop is not available until ${weekDayName}, do you want to pre-order now?` : "This shop is open",
                            isMerchantClose: false,
                            logoImage: account.merchantData && account.merchantData.logoImage ?
                                account.merchantData.logoImage : "",
                            merchantTypeId: account.merchantData && account.merchantData.merchantTypeId ?
                                account.merchantData.merchantTypeId._id : "",
                            merchantTypeName: account.merchantData && account.merchantData.merchantTypeId ?
                                account.merchantData.merchantTypeId.name : "",
                            // timings: (account.merchantData && account.merchantData.timings) ? account.merchantData.timings : {},
                        };

                        if (popularProducts && popularProducts.length) {
                            popularProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://drive.google.com/uc?export=download&id=1WyygI3FR9LkVlcSQOYtSts_6LPG7bB4p';
                                }
                            });
                        }

                        if (promotionalProducts && promotionalProducts.length) {
                            promotionalProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://drive.google.com/uc?export=download&id=1WyygI3FR9LkVlcSQOYtSts_6LPG7bB4p';
                                }
                            });
                        }

                        console.log('categoriesArr', {
                            merchantDetails: finalMerchantResponse,
                            isMerchantExist: finalMerchantResponse ? true : false,
                            promotionalProducts,
                            popularProducts,
                            categories: categoriesArr,
                        })

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: "Merchant details fetched successfully.",
                            data: {
                                merchantDetails: finalMerchantResponse,
                                isMerchantExist: finalMerchantResponse ? true : false,
                                promotionalProducts,
                                popularProducts,
                                categories: categoriesArr,
                            },
                        });


                    }
                }
            );
        })
        .catch((err) => {
            logController.createLog(
                "error",
                "high",
                "Error in searching account.",
                "",
                "", {
                err
            },
                ""
            );
            return next({
                msgCode: 20028
            });
        });
};

let getMerchantWebDetails = async (req, res, next) => {
    let merchantId =
        req.merchantsFound && req.merchantsFound.length ?
            req.merchantsFound[0]._id :
            req.params.merchantId,
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 48,
        searchProductName = req.query.productName || "",
        timeZone = _.trim(req.query.timeZone) || "Europe/London",
        weekDay = req.query.weekDay || "";

    if (limit === 5 && searchProductName) {
        limit = 40;
    }

    if (!req.params.merchantId && !req.merchantsFound.length) {
        return responseModule.successResponse(res, {
            success: 1,
            message: "Merchant details fetched successfully.",
            data: {
                merchantDetails: {},
                isMerchantExist: false,
                promotionalProducts: [],
                popularProducts: [],
                categories: [],
            },
        });
    }

    accounts
        .findOne({
            _id: merchantId
        }, {
            isMerchant: 1,
            "merchantData.name": 1,
            "merchantData.avgRating": 1,
            "merchantData.reviewsCount": 1,
            "merchantData.image": 1,
            "merchantData.phoneNumber": 1,
            "merchantData.endHours": 1,
            "merchantData.endMinutes": 1,
            "merchantData.timings": 1,
            "merchantData.logoImage": 1,
            "merchantData.merchantTypeId": 1,
            "merchantData.address": 1,
            "merchantData.alias": 1,
            "merchantData.isAllowPreOrder": 1,
            "merchantData.isMerchantClosed": 1,
        })
        .populate({
            path: "merchantData.merchantTypeId",
            model: "merchantTypes"
        })
        .lean()
        .then((account) => {
            if (!account || !account.isMerchant) {
                return next({
                    msgCode: 30022
                });
            }

            if (!account.merchantData) {
                return next({
                    msgCode: 20028
                });
            }

            let popularProducts = [],
                categoriesArr = [],
                promotionalProducts = [];

            asyncLib.parallel(
                [
                    (promotionalProductsCb) => {
                        if (offset === 0) {
                            let filter = {

                                status: 1,
                                startDate: {
                                    $lte: moment().unix()
                                },
                                endDate: {
                                    $gte: moment().unix()
                                },
                            };

                            return promotions
                                .find(filter)
                                .skip(0)
                                .limit(5)
                                .lean()
                                .then((promotionsFound) => {
                                    if (promotionsFound && promotionsFound.length) {
                                        let pFilter = {
                                            name: {
                                                $regex: searchProductName,
                                                $options: "i",
                                            },
                                            promotionId: promotionsFound.map((promotion) => {
                                                return promotion._id;
                                            }),
                                            merchant: merchantId,
                                            stockAvailable: {
                                                $gt: 0
                                            }
                                        };

                                        return products
                                            .find(pFilter, {
                                                name: 1,
                                                price: 1,
                                                discountedPrice: 1,
                                                promotionalPrice: 1,
                                                image: 1,
                                                description: 1,
                                                stockAvailable: 1,
                                                order: 1,
                                                stockSold: 1
                                            })
                                            .sort({
                                                order: -1,
                                                stockSold: -1
                                            })
                                            .skip(offset)
                                            .limit(limit)
                                            .lean()
                                            .then((promotionalProductsFound) => {
                                                console.log("productsFd", promotionalProductsFound);
                                                if (
                                                    promotionalProductsFound &&
                                                    promotionalProductsFound.length
                                                ) {
                                                    promotionalProductsFound.forEach((product) => {
                                                        product.price = product.price || 0;
                                                        product.discountedPrice =
                                                            product.discountedPrice || 0;
                                                        product.stockAvailable =
                                                            product.stockAvailable || 0;
                                                        product.promotionalPrice =
                                                            product.promotionalPrice || 0;
                                                        product.image =
                                                            (typeof product.image === "string" ?
                                                                product.image :
                                                                product.image[0]) || "";
                                                        product.description = product.description || "";
                                                        product.isStockAvailable =
                                                            product && product.stockAvailable > 0 ?
                                                                true :
                                                                false;
                                                    });

                                                    promotionalProducts = promotionalProductsFound;
                                                    return promotionalProductsCb();
                                                } else {
                                                    return promotionalProductsCb();
                                                }
                                            })
                                            .catch((err) => {
                                                return promotionalProductsCb({
                                                    msgCode: 30023
                                                });
                                            });
                                    } else {
                                        return promotionalProductsCb();
                                    }
                                })
                                .catch((err) => {
                                    return promotionalProductsCb({
                                        msgCode: 30023
                                    });
                                });
                        } else {
                            return promotionalProductsCb();
                        }
                    },
                    (popularProductsCb) => {
                        // if (offset === 0) {
                        let filter = {
                            merchant: merchantId,
                            isArchive: false,
                            //stockSold: { $gt: 0 },
                            stockAvailable: { $gt: 0 },
                            name: {
                                $regex: searchProductName,
                                $options: "i",
                            },
                        };
                        return products
                            .find(filter, {
                                name: 1,
                                price: 1,
                                discountedPrice: 1,
                                promotionalPrice: 1,
                                image: 1,
                                stockAvailable: 1,
                                order: 1,
                                stockSold: 1
                            })
                            .sort({
                                order: -1,
                                stockSold: -1
                            })
                            .skip(offset)
                            .limit(limit)
                            .lean()
                            .then((popularProductsFound) => {
                                if (popularProductsFound && popularProductsFound.length) {
                                    popularProductsFound.forEach((element) => {
                                        element.image =
                                            typeof element.image === "string" ?
                                                element.image :
                                                element.image[0];
                                        element.isStockAvailable =
                                            element && element.stockAvailable > 0 ? true : false;
                                    });
                                    popularProducts = popularProductsFound;
                                }
                                return popularProductsCb();
                            })
                            .catch((err) => {
                                return popularProductsCb({
                                    msgCode: 30023
                                });
                            });
                        // } else {
                        //     return popularProductsCb();
                        // }
                    },
                    (categoriesCb) => {
                        let categoriesFilter = {
                            merchant: merchantId,
                            productsLinked: {
                                $gt: 0
                            },
                            isArchive: false,
                            isParentCategory: false
                        };

                        return categories
                            .find(categoriesFilter)
                            // .sort({
                            //     position: -1,
                            //     productsLinked: -1
                            // })
                            // .skip(offset)
                            // .limit(limit)
                            .lean()
                            .then((categoriesFound) => {
                                if (categoriesFound.length) {
                                    let productsFilter = {
                                        merchant: mongoose.Types.ObjectId(merchantId),
                                        category: {
                                            $in: categoriesFound.map((category) => category._id),
                                        },
                                        isArchive: false,
                                        name: {
                                            $regex: searchProductName,
                                            $options: "i",
                                        },
                                    };
                                    // console.log('product', productsFilter);
                                    return products
                                        .aggregate([{
                                            $match: productsFilter
                                        },
                                        {
                                            $lookup: {
                                                from: "categories",
                                                localField: "category",
                                                foreignField: "_id",
                                                as: "categoryDetails",
                                            },
                                        },
                                        {
                                            $unwind: "$categoryDetails",
                                        },
                                        {
                                            $group: {
                                                _id: "$category",
                                                name: {
                                                    $first: "$categoryDetails.name"
                                                },
                                                position: {
                                                    $first: "$categoryDetails.position"
                                                },
                                                productsLinked: {
                                                    $first: "$categoryDetails.productsLinked"
                                                },
                                                createdAt: {
                                                    $first: "$categoryDetails.createdAt"
                                                },

                                                products: {
                                                    $push: "$$ROOT"
                                                },
                                            },
                                        },
                                        {
                                            $project: {
                                                name: 1,
                                                position: 1,
                                                productsLinked:1,
                                                "products._id": 1,
                                                "products.name": 1,
                                                "products.image": 1,
                                                "products.price": 1,
                                                "products.discountedPrice": 1,
                                                "products.promotionalPrice": 1,
                                                "products.stockAvailable": 1,
                                            },
                                        },
                                        {
                                            $sort: {
                                                "position": 1,
                                                "productsLinked": 1
                                            },
                                        },

                                        ])
                                        .then((productsFound) => {
                                            // console.log('products found', productsFound);
                                            if (productsFound && productsFound.length) {
                                                productsFound.forEach((category) => {
                                                    if (category.products && category.products.length) {
                                                        category.products.forEach((element) => {
                                                            element.image =
                                                                typeof element.image === "string" ?
                                                                    element.image :
                                                                    element.image[0];
                                                            element.isStockAvailable =
                                                                element && element.stockAvailable > 0 ?
                                                                    true :
                                                                    false;
                                                        });
                                                        if (category.products.length > 5) {
                                                            category.products = category.products.slice(0, 5);
                                                        }
                                                        // category.products.forEach(product => {
                                                        // 	product.price = product.price;
                                                        // 	product.discountedPrice = product.discountedPrice;
                                                        // });
                                                    }
                                                });
                                                categoriesArr = productsFound;
                                            }

                                            return categoriesCb();
                                        });
                                } else {
                                    return categoriesCb();
                                }
                            })
                            .catch((err) => {
                                console.log(err);
                                return categoriesCb({
                                    msgCode: 30023
                                });
                            });
                    },
                ],
                async (err) => {
                    if (err) {
                        return next(err);
                    } else {
                        let endTime = {
                            hour: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endHours : 0,
                            minutes: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endMinutes : 0,
                        },
                            startTime = {
                                hour: account.merchantData && account.merchantData.startHours ?
                                    account.merchantData.startHours : 0,
                                minutes: account.merchantData && account.merchantData.startMinutes ?
                                    account.merchantData.startMinutes : 0,
                            },
                            weekDayName = "",
                            isMerchantClose = false;
                        if (account.merchantData && account.merchantData.timings) {
                            let timings = account.merchantData.timings;
                            if (timings.customDaysFlag) {
                                if (timings.daysTiming) {
                                    let dayTimings = timings.daysTiming;
                                    let weekTime = _.find(dayTimings, (dayTime) => {
                                        return dayTime.day === weekDay && dayTime.enabled === true;
                                    });
                                    if (weekTime) {
                                        endTime.hour =
                                            weekTime.timings && weekTime.timings.closingHour ?
                                                weekTime.timings.closingHour :
                                                0;
                                        endTime.minutes =
                                            weekTime.timings && weekTime.timings.closingMin ?
                                                weekTime.timings.closingMin :
                                                0;

                                        startTime.hour =
                                            weekTime.timings && weekTime.timings.openingHour ?
                                                weekTime.timings.openingHour :
                                                0;
                                        startTime.minutes =
                                            weekTime.timings && weekTime.timings.openingMin ?
                                                weekTime.timings.openingMin :
                                                0;
                                        let currentDate = moment.utc().tz(timeZone);

                                        if (
                                            moment
                                                .utc({
                                                    hour: endTime.hour,
                                                    minutes: endTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() <
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0;
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    weekDayName =
                                                        weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                            weekdaysArray[i + 1].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        } else if (
                                            moment
                                                .utc({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() >
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0,
                                                getCurrentDay = moment().isoWeekday(),
                                                days = [
                                                    "Monday",
                                                    "Tuesday",
                                                    "Wednesday",
                                                    "Thursday",
                                                    "Friday",
                                                    "Saturday",
                                                    "Sunday",
                                                ];
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    if (days[getCurrentDay - 1] === weekDay) {
                                                        weekDayName =
                                                            "Today" +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a");
                                                        break;
                                                    } else {
                                                        weekDayName =
                                                            weekdaysArray[i] && weekdaysArray[i].day ?
                                                                weekdaysArray[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                // if (days[getCurrentDay - 1] === weekDay) {
                                                //     weekDayName = 'Today' + ' ' + moment({ hour: startTime.hour, minutes: startTime.minutes }).format('hh:mm a');
                                                //     // break;
                                                // } else {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                // break;
                                                // }
                                            }

                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        }
                                    } else {
                                        let dayTimings = timings.daysTiming,
                                            weekDayIndex = 0;
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        });
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                weekDayName =
                                                    weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                        weekdaysArray[i + 1].day +
                                                        " " +
                                                        moment({
                                                            hour: weekdaysArray[i + 1].timings
                                                                .openingHour,
                                                            minutes: weekdaysArray[i + 1].timings.openingMin,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: dayTimings[i].timings.openingHour,
                                                                minutes: dayTimings[i].timings.openingMin,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        isMerchantClose = true;
                                    }
                                }
                            } else {
                                endTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.closingHour ?
                                        timings.defaultTimings.closingHour :
                                        0;
                                endTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.closingMin ?
                                        timings.defaultTimings.closingMin :
                                        0;

                                startTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.openingHour ?
                                        timings.defaultTimings.openingHour :
                                        0;
                                startTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.openingMin ?
                                        timings.defaultTimings.openingMin :
                                        0;

                                let currentDate = moment.utc().tz(timeZone),
                                    weekDayIndex = 0,
                                    dayTimings = timings.daysTiming;

                                if (
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    });
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            weekDayName =
                                                weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                    weekdaysArray[i + 1].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    }),
                                        weekDayIndex = 0,
                                        getCurrentDay = moment().isoWeekday(),
                                        days = [
                                            "Monday",
                                            "Tuesday",
                                            "Wednesday",
                                            "Thursday",
                                            "Friday",
                                            "Saturday",
                                            "Sunday",
                                        ];
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            if (
                                                days[getCurrentDay - 1] === weekDay &&
                                                weekdaysArray[i].enabled === true
                                            ) {
                                                weekDayName =
                                                    "Today" +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a");
                                                break;
                                            } else {
                                                weekDayName =
                                                    weekdaysArray[i] && weekdaysArray[i].day ?
                                                        weekdaysArray[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix() &&
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let checkToday = _.find(dayTimings, (dayTime) => {
                                        return (
                                            dayTime.enabled === true &&
                                            req.query.weekDay &&
                                            dayTime.day == req.query.weekDay
                                        );
                                    });

                                    if (!checkToday) {
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        }),
                                            weekDayIndex = 0,
                                            getCurrentDay = moment().isoWeekday(),
                                            days = [
                                                "Monday",
                                                "Tuesday",
                                                "Wednesday",
                                                "Thursday",
                                                "Friday",
                                                "Saturday",
                                                "Sunday",
                                            ];
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                if (
                                                    days[getCurrentDay - 1] === weekDay &&
                                                    weekdaysArray[i].enabled === true
                                                ) {
                                                    weekDayName =
                                                        "Today" +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a");
                                                    break;
                                                } else {
                                                    weekDayName =
                                                        weekdaysArray[i] && weekdaysArray[i].day ?
                                                            weekdaysArray[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        isMerchantClose = true;
                                    }
                                }
                            }
                        }

                        let endTimeFormat = "Open";
                        if (
                            (endTime.hour > 0 || endTime.hour !== "") &&
                            (endTime.minutes > 0 || endTime.minutes !== "")
                        ) {
                            endTimeFormat =
                                "Order until " +
                                moment({
                                    hour: endTime.hour,
                                    minutes: endTime.minutes,
                                }).format("hh:mm A");
                        }

                        let isAllergic = false;

                        if (
                            account.merchantData &&
                            account.merchantData.merchantTypeId &&
                            account.merchantData.merchantTypeId.isAllergic
                        ) {
                            isAllergic = true;
                        }

                        if (
                            account.merchantData["isMerchantClosed"] === false &&
                            isMerchantClose === true &&
                            account.merchantData.isAllowPreOrder
                        ) {
                            endTimeFormat = "Pre-Order";
                        } else if (isMerchantClose) {
                            endTimeFormat = "Closed";
                        }


                        let finalMerchantResponse = {
                            _id: account._id,
                            name: account.merchantData.name,
                            bannerImages: req.bannerImages || [],
                            image: typeof account.merchantData.image === "string" ?
                                account.merchantData.image : account.merchantData.image[0],
                            phoneNumber: account.merchantData.phoneNumber || "",
                            isAllergic: false,
                            avgRating: account.merchantData.avgRating,
                            reviewsCount: account.merchantData.reviewsCount,
                            address: account.merchantData.address,
                            isPreOrder: false,
                            alias: account.merchantData.alias || "",
                            // isPreOrder: account.merchantData['isMerchantClosed'] === true ? false : (isMerchantClose === false ? false : account.merchantData.isAllowPreOrder || false),
                            // endTime: endTimeFormat,
                            endTime: "",
                            dialogeInfo: isMerchantClose ?
                                `This shop is not available until ${weekDayName}, do you want to pre-order now?` : "This shop is open",
                            isMerchantClose: false,
                            logoImage: account.merchantData && account.merchantData.logoImage ?
                                account.merchantData.logoImage : "",
                            merchantTypeId: account.merchantData && account.merchantData.merchantTypeId ?
                                account.merchantData.merchantTypeId._id : "",
                            merchantTypeName: account.merchantData && account.merchantData.merchantTypeId ?
                                account.merchantData.merchantTypeId.name : "",
                            // timings: (account.merchantData && account.merchantData.timings) ? account.merchantData.timings : {},
                        };

                        if (popularProducts && popularProducts.length) {
                            popularProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                                }
                            });
                        }

                        if (promotionalProducts && promotionalProducts.length) {
                            promotionalProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                                }
                            });
                        }

                        let filter = {
                            merchant: merchantId,
                            isArchive: false,
                            // stockSold: {$gt: 0},
                            name: {
                                $regex: searchProductName,
                                $options: "i",
                            },
                        };

                        let totalProducts = await products.count(filter);

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: "Merchant details fetched successfully.",
                            data: {
                                merchantDetails: finalMerchantResponse,
                                isMerchantExist: finalMerchantResponse ? true : false,
                                promotionalProducts,
                                popularProducts,
                                totalProducts,
                                categories: categoriesArr,
                            },
                        });


                    }
                }
            );
        })
        .catch((err) => {
            logController.createLog(
                "error",
                "high",
                "Error in searching account.",
                "",
                "", {
                err
            },
                ""
            );
            return next({
                msgCode: 20028
            });
        });
};

/* **************************************************** Fetch Merchant Details Web ********************************************************/
let getMerchantDetailListing = (req, res, next) => {
    const merchantAlias = req.params.merchantId,
        // offset = parseInt(req.query.offset) || 0,
        searchProductName = req.query.productName || "",
        categoryId = req.query.categoryId === 'undefined' ? null : req.query.categoryId || null,
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 48,
        minPrice = req.query.minPrice || 0,
        maxPrice = req.query.maxPrice || 0,
        isPriceFilterApplied = parseInt(req.query.isPriceFilterApplied) || 0,
        timeZone = _.trim(req.query.timeZone) || "Europe/London",
        weekDay = req.query.weekDay || "";

    let merchantId = null;

    // console.log('merchantId', merchantId);
    accounts
        .findOne({
            "merchantData.alias": merchantAlias
        }, {
            isMerchant: 1,
            "merchantData.name": 1,
            "merchantData.avgRating": 1,
            "merchantData.reviewsCount": 1,
            "merchantData.image": 1,
            "merchantData.bannerImages": 1,
            "merchantData.phoneNumber": 1,
            "merchantData.endHours": 1,
            "merchantData.endMinutes": 1,
            "merchantData.timings": 1,
            "merchantData.logoImage": 1,
            "merchantData.merchantTypeId": 1,
            "merchantData.address": 1,
            "merchantData.isAllowPreOrder": 1,
            "merchantData.isMerchantClose": 1,
        })
        .populate({
            path: "merchantData.merchantTypeId",
            model: "merchantTypes"
        })
        .lean()
        .then((account) => {
            merchantId = account._id;
            if (!account || !account.isMerchant) {
                return next({
                    msgCode: 30022
                });
            }

            if (!account.merchantData) {
                return next({
                    msgCode: 20028
                });
            }

            let popularProducts = [],
                categoriesArr = [],
                promotionalProducts = [];

            asyncLib.parallel(
                [
                    (promotionalProductsCb) => {
                        if (offset === 0) {
                            let filter = {

                                status: 1,
                                startDate: {
                                    $lte: moment().unix()
                                },
                                endDate: {
                                    $gte: moment().unix()
                                },
                            };

                            return promotions
                                .find(filter)
                                .limit(5)
                                .skip(0)
                                .lean()
                                .then((promotionsFound) => {
                                    if (promotionsFound && promotionsFound.length) {
                                        let pFilter = {
                                            name: {
                                                $regex: searchProductName,
                                                $options: "i",
                                            },
                                            promotionId: promotionsFound.map((promotion) => {
                                                return promotion._id;
                                            }),
                                            merchant: merchantId,
                                            stockAvailable: { $gt: 0 }

                                        };

                                        if (isPriceFilterApplied === 1) {
                                            pFilter.$and = [{
                                                price: {
                                                    $gte: minPrice
                                                },
                                            },
                                            {
                                                price: {
                                                    $lte: maxPrice
                                                },
                                            },
                                            ];
                                        }

                                        if (categoryId) {
                                            pFilter.category = categoryId;
                                        }

                                        return products
                                            .find(pFilter, {
                                                name: 1,
                                                price: 1,
                                                discountedPrice: 1,
                                                promotionalPrice: 1,
                                                image: 1,
                                                description: 1,
                                                stockAvailable: 1,
                                                order: 1,
                                                stockSold: 1
                                            })
                                            .sort({
                                                order: -1,
                                                stockSold: -1
                                            })
                                            .limit(limit)
                                            .skip(offset)
                                            .lean()
                                            .then((promotionalProductsFound) => {
                                                if (
                                                    promotionalProductsFound &&
                                                    promotionalProductsFound.length
                                                ) {
                                                    promotionalProductsFound.forEach((product) => {
                                                        product.price = product.price || 0;
                                                        product.discountedPrice =
                                                            product.discountedPrice || 0;
                                                        product.promotionalPrice =
                                                            product.promotionalPrice || 0;
                                                        product.image =
                                                            (typeof product.image === "string" ?
                                                                product.image :
                                                                product.image[0]) || "";
                                                        product.description = product.description || "";
                                                        product.isStockAvailable =
                                                            product && product.stockAvailable > 0 ?
                                                                true :
                                                                false;
                                                    });

                                                    promotionalProducts = promotionalProductsFound;
                                                    return promotionalProductsCb();
                                                } else {
                                                    return promotionalProductsCb();
                                                }
                                            })
                                            .catch((err) => {
                                                return promotionalProductsCb({
                                                    msgCode: 30023
                                                });
                                            });
                                    } else {
                                        return promotionalProductsCb();
                                    }
                                })
                                .catch((err) => {
                                    return promotionalProductsCb({
                                        msgCode: 30023
                                    });
                                });
                        } else {
                            return promotionalProductsCb();
                        }
                    },
                    (popularProductsCb) => {
                        // if (offset === 0) {
                        let filter = {
                            merchant: merchantId,
                            isArchive: false,
                            // stockSold: {$gt: 0},
                            name: {
                                $regex: searchProductName,
                                $options: "i",
                            },
                        };

                        if (isPriceFilterApplied === 1) {
                            filter.$and = [{
                                price: {
                                    $gte: minPrice
                                },
                            },
                            {
                                price: {
                                    $lte: maxPrice
                                },
                            },
                            ];
                        }

                        if (categoryId) {
                            filter.category = categoryId;
                        }
                        if (searchProductName == "") {
                            filter.$and = [{
                                stockAvailable: { $gt: 0 }
                            }]
                        }

                        return products
                            .find(filter, {
                                name: 1,
                                price: 1,
                                discountedPrice: 1,
                                promotionalPrice: 1,
                                image: 1,
                                alias: 1,
                                stockAvailable: 1,
                                stockSold: 1,
                                order: 1
                            })
                            .limit(limit)
                            .skip(offset)
                            .sort({
                                order: -1,
                                stockSold: -1
                            })
                            .lean()
                            .then((popularProductsFound) => {
                                if (popularProductsFound && popularProductsFound.length) {
                                    popularProductsFound.forEach((element) => {
                                        element.image =
                                            typeof element.image === "string" ?
                                                element.image :
                                                element.image[0];
                                        element.isStockAvailable =
                                            element && element.stockAvailable > 0 ? true : false;
                                    });
                                    popularProducts = popularProductsFound;
                                }
                                return popularProductsCb();
                            })
                            .catch((err) => {
                                return popularProductsCb({
                                    msgCode: 30023
                                });
                            });
                        // } else {
                        //     return popularProductsCb();
                        // }
                    },
                    (categoriesCb) => {
                        let categoriesFilter = {
                            merchant: merchantId,
                            productsLinked: {
                                $gt: 0
                            },
                            isArchive: false,
                        };

                        return categories
                            .find(categoriesFilter, {
                                isArchive: 1,
                                productsLinked: 1,
                                name: 1,
                                merchant: 1,
                                position: 1
                            })
                            .sort({
                                position: 1,
                                productsLinked: 1
                            })
                            .lean()
                            .then((categoriesFound) => {
                                if (categoriesFound.length) {
                                    categoriesArr = categoriesFound;
                                    return categoriesCb();
                                } else {
                                    return categoriesCb();
                                }
                            })
                            .catch((err) => {
                                console.log(err);
                                return categoriesCb({
                                    msgCode: 30023
                                });
                            });
                    },
                ],
                async (err) => {
                    if (err) {
                        return next(err);
                    } else {
                        let endTime = {
                            hour: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endHours : 0,
                            minutes: account.merchantData && account.merchantData.endHours ?
                                account.merchantData.endMinutes : 0,
                        },
                            startTime = {
                                hour: account.merchantData && account.merchantData.startHours ?
                                    account.merchantData.startHours : 0,
                                minutes: account.merchantData && account.merchantData.startMinutes ?
                                    account.merchantData.startMinutes : 0,
                            },
                            weekDayName = "",
                            isMerchantClose = false;
                        if (account.merchantData && account.merchantData.timings) {
                            let timings = account.merchantData.timings;
                            if (timings.customDaysFlag) {
                                if (timings.daysTiming) {
                                    let dayTimings = timings.daysTiming;
                                    let weekTime = _.find(dayTimings, (dayTime) => {
                                        return dayTime.day === weekDay && dayTime.enabled === true;
                                    });
                                    if (weekTime) {
                                        endTime.hour =
                                            weekTime.timings && weekTime.timings.closingHour ?
                                                weekTime.timings.closingHour :
                                                0;
                                        endTime.minutes =
                                            weekTime.timings && weekTime.timings.closingMin ?
                                                weekTime.timings.closingMin :
                                                0;

                                        startTime.hour =
                                            weekTime.timings && weekTime.timings.openingHour ?
                                                weekTime.timings.openingHour :
                                                0;
                                        startTime.minutes =
                                            weekTime.timings && weekTime.timings.openingMin ?
                                                weekTime.timings.openingMin :
                                                0;
                                        let currentDate = moment.utc().tz(timeZone);

                                        if (
                                            moment
                                                .utc({
                                                    hour: endTime.hour,
                                                    minutes: endTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() <
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0;
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    weekDayName =
                                                        weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                            weekdaysArray[i + 1].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        } else if (
                                            moment
                                                .utc({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                })
                                                .tz(timeZone)
                                                .unix() >
                                            moment
                                                .utc({
                                                    hour: currentDate.hours(),
                                                    minutes: currentDate.minutes(),
                                                })
                                                .tz(timeZone)
                                                .unix()
                                        ) {
                                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                                return dayTime.enabled === true;
                                            }),
                                                weekDayIndex = 0,
                                                getCurrentDay = moment().isoWeekday(),
                                                days = [
                                                    "Monday",
                                                    "Tuesday",
                                                    "Wednesday",
                                                    "Thursday",
                                                    "Friday",
                                                    "Saturday",
                                                    "Sunday",
                                                ];
                                            for (let i = 0; i < weekdaysArray.length; i++) {
                                                if (weekdaysArray[i].day === weekDay) {
                                                    if (days[getCurrentDay - 1] === weekDay) {
                                                        weekDayName =
                                                            "Today" +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a");
                                                        break;
                                                    } else {
                                                        weekDayName =
                                                            weekdaysArray[i] && weekdaysArray[i].day ?
                                                                weekdaysArray[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "N/A") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            if (_.trim(weekDayName) === "") {
                                                for (let i = 0; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].day === weekDay) {
                                                        weekDayIndex = i;
                                                        break;
                                                    }
                                                }
                                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                    if (dayTimings[i].enabled === true) {
                                                        weekDayName =
                                                            dayTimings[i] && dayTimings[i].day ?
                                                                dayTimings[i].day +
                                                                " " +
                                                                moment({
                                                                    hour: startTime.hour,
                                                                    minutes: startTime.minutes,
                                                                }).format("hh:mm a") || "N/A" :
                                                                "N/A";
                                                        break;
                                                    }
                                                }
                                            }
                                            if (_.trim(weekDayName) === "") {
                                                weekDayName =
                                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                                        weekdaysArray[0].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                            }

                                            isMerchantClose = true;
                                        }
                                    } else {
                                        let dayTimings = timings.daysTiming,
                                            weekDayIndex = 0;
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        });
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                weekDayName =
                                                    weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                        weekdaysArray[i + 1].day +
                                                        " " +
                                                        moment({
                                                            hour: weekdaysArray[i + 1].timings
                                                                .openingHour,
                                                            minutes: weekdaysArray[i + 1].timings.openingMin,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: dayTimings[i].timings.openingHour,
                                                                minutes: dayTimings[i].timings.openingMin,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: weekdaysArray[0].timings.openingHour,
                                                        minutes: weekdaysArray[0].timings.openingMin,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }
                                        isMerchantClose = true;
                                    }
                                }
                            } else {
                                endTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.closingHour ?
                                        timings.defaultTimings.closingHour :
                                        0;
                                endTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.closingMin ?
                                        timings.defaultTimings.closingMin :
                                        0;

                                startTime.hour =
                                    timings.defaultTimings && timings.defaultTimings.openingHour ?
                                        timings.defaultTimings.openingHour :
                                        0;
                                startTime.minutes =
                                    timings.defaultTimings && timings.defaultTimings.openingMin ?
                                        timings.defaultTimings.openingMin :
                                        0;

                                let currentDate = moment.utc().tz(timeZone),
                                    weekDayIndex = 0,
                                    dayTimings = timings.daysTiming;

                                if (
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    });
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            weekDayName =
                                                weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                    weekdaysArray[i + 1].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                        return dayTime.enabled === true;
                                    }),
                                        weekDayIndex = 0,
                                        getCurrentDay = moment().isoWeekday(),
                                        days = [
                                            "Monday",
                                            "Tuesday",
                                            "Wednesday",
                                            "Thursday",
                                            "Friday",
                                            "Saturday",
                                            "Sunday",
                                        ];
                                    for (let i = 0; i < weekdaysArray.length; i++) {
                                        if (weekdaysArray[i].day === weekDay) {
                                            if (
                                                days[getCurrentDay - 1] === weekDay &&
                                                weekdaysArray[i].enabled === true
                                            ) {
                                                weekDayName =
                                                    "Today" +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a");
                                                break;
                                            } else {
                                                weekDayName =
                                                    weekdaysArray[i] && weekdaysArray[i].day ?
                                                        weekdaysArray[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "N/A") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    if (_.trim(weekDayName) === "") {
                                        for (let i = 0; i < dayTimings.length; i++) {
                                            if (dayTimings[i].day === weekDay) {
                                                weekDayIndex = i;
                                                break;
                                            }
                                        }
                                        for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                            if (dayTimings[i].enabled === true) {
                                                weekDayName =
                                                    dayTimings[i] && dayTimings[i].day ?
                                                        dayTimings[i].day +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a") || "N/A" :
                                                        "N/A";
                                                break;
                                            }
                                        }
                                    }
                                    if (_.trim(weekDayName) === "") {
                                        weekDayName =
                                            weekdaysArray[0] && weekdaysArray[0].day ?
                                                weekdaysArray[0].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                    }

                                    isMerchantClose = true;
                                } else if (
                                    moment
                                        .utc({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() <
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix() &&
                                    moment
                                        .utc({
                                            hour: endTime.hour,
                                            minutes: endTime.minutes,
                                        })
                                        .tz(timeZone)
                                        .unix() >
                                    moment
                                        .utc({
                                            hour: currentDate.hours(),
                                            minutes: currentDate.minutes(),
                                        })
                                        .tz(timeZone)
                                        .unix()
                                ) {
                                    let checkToday = _.find(dayTimings, (dayTime) => {
                                        return (
                                            dayTime.enabled === true &&
                                            req.query.weekDay &&
                                            dayTime.day == req.query.weekDay
                                        );
                                    });

                                    if (!checkToday) {
                                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                            return dayTime.enabled === true;
                                        }),
                                            weekDayIndex = 0,
                                            getCurrentDay = moment().isoWeekday(),
                                            days = [
                                                "Monday",
                                                "Tuesday",
                                                "Wednesday",
                                                "Thursday",
                                                "Friday",
                                                "Saturday",
                                                "Sunday",
                                            ];
                                        for (let i = 0; i < weekdaysArray.length; i++) {
                                            if (weekdaysArray[i].day === weekDay) {
                                                if (
                                                    days[getCurrentDay - 1] === weekDay &&
                                                    weekdaysArray[i].enabled === true
                                                ) {
                                                    weekDayName =
                                                        "Today" +
                                                        " " +
                                                        moment({
                                                            hour: startTime.hour,
                                                            minutes: startTime.minutes,
                                                        }).format("hh:mm a");
                                                    break;
                                                } else {
                                                    weekDayName =
                                                        weekdaysArray[i] && weekdaysArray[i].day ?
                                                            weekdaysArray[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "N/A") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        if (_.trim(weekDayName) === "") {
                                            for (let i = 0; i < dayTimings.length; i++) {
                                                if (dayTimings[i].day === weekDay) {
                                                    weekDayIndex = i;
                                                    break;
                                                }
                                            }
                                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                                if (dayTimings[i].enabled === true) {
                                                    weekDayName =
                                                        dayTimings[i] && dayTimings[i].day ?
                                                            dayTimings[i].day +
                                                            " " +
                                                            moment({
                                                                hour: startTime.hour,
                                                                minutes: startTime.minutes,
                                                            }).format("hh:mm a") || "N/A" :
                                                            "N/A";
                                                    break;
                                                }
                                            }
                                        }
                                        if (_.trim(weekDayName) === "") {
                                            weekDayName =
                                                weekdaysArray[0] && weekdaysArray[0].day ?
                                                    weekdaysArray[0].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                        }

                                        isMerchantClose = true;
                                    }
                                }
                            }
                        }

                        let endTimeFormat = "Open";
                        if (
                            (endTime.hour > 0 || endTime.hour !== "") &&
                            (endTime.minutes > 0 || endTime.minutes !== "")
                        ) {
                            endTimeFormat =
                                "Order until " +
                                moment({
                                    hour: endTime.hour,
                                    minutes: endTime.minutes,
                                }).format("hh:mm A");
                        }

                        let isAllergic = false;

                        if (
                            account.merchantData &&
                            account.merchantData.merchantTypeId &&
                            account.merchantData.merchantTypeId.isAllergic
                        ) {
                            isAllergic = true;
                        }

                        if (popularProducts && popularProducts.length) {
                            popularProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                                }
                            });
                        }

                        if (promotionalProducts && promotionalProducts.length) {
                            promotionalProducts.forEach(element => {
                                if (element.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                                    element.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                                }
                            });
                        }

                        let filter = {
                            merchant: merchantId,
                            isArchive: false,
                            // stockSold: {$gt: 0},
                            name: {
                                $regex: searchProductName,
                                $options: "i",
                            },
                        };

                        if (isPriceFilterApplied === 1) {
                            filter.$and = [{
                                price: {
                                    $gte: minPrice
                                },
                            },
                            {
                                price: {
                                    $lte: maxPrice
                                },
                            },
                            ];
                        }

                        if (categoryId) {
                            filter.category = categoryId;
                        }

                        let totalProducts = await products.count(filter);

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: "Merchant details fetched successfully.",
                            data: {
                                merchantDetails: {
                                    _id: account._id,
                                    name: account.merchantData.name,
                                    bannerImages: req.bannerImages || [],
                                    image: typeof account.merchantData.image === "string" ?
                                        account.merchantData.image : account.merchantData.image[0],
                                    phoneNumber: account.merchantData.phoneNumber || "",
                                    isAllergic,
                                    avgRating: account.merchantData.avgRating,
                                    reviewsCount: account.merchantData.reviewsCount,
                                    address: account.merchantData.address,
                                    isPreOrder: false,
                                    endTime: endTimeFormat,
                                    dialogeInfo: (
                                        (account &&
                                            account.merchantData &&
                                            account.merchantData.isMerchantClosed) ||
                                            false ?
                                            account.merchantData.isMerchantClosed :
                                            isMerchantClose
                                    ) ?
                                        `This shop is not available until ${weekDayName}, do you want to pre-order now?` : "This shop is open",
                                    isMerchantClose: false,
                                    logoImage: account.merchantData && account.merchantData.logoImage ?
                                        account.merchantData.logoImage : "",
                                    merchantTypeId: account.merchantData && account.merchantData.merchantTypeId ?
                                        account.merchantData.merchantTypeId._id : "",
                                    merchantTypeName: account.merchantData && account.merchantData.merchantTypeId ?
                                        account.merchantData.merchantTypeId.name : "",
                                    // timings: (account.merchantData && account.merchantData.timings) ? account.merchantData.timings : {},
                                },
                                promotionalProducts,
                                popularProducts,
                                totalProducts,
                                categories: categoriesArr,
                            },
                        });
                    }
                }
            );
        })
        .catch((err) => {
            logController.createLog(
                "error",
                "high",
                "Error in searching account.",
                "",
                "", {
                err
            },
                ""
            );
            return next({
                msgCode: 20028
            });
        });
};

/* **************************************************** Fetch Products List *************************************************************/
let getProductsList = (req, res, next) => {
    let categoryId = req.body.categoryId || "",
        merchantId = req.body.merchantId,
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 10,
        productsCount = 0,
        searchProductName = req.body.productName || "",
        filter = {
            merchant: merchantId,
            isArchive: false,
            name: {
                $regex: searchProductName,
                $options: "i",
            },
            stockAvailable: {
                $gt: 0
            }
        },
        sortField = {
            order: -1,
            stockSold: -1,
            _id: 1

        };

    if (categoryId === "") {
        offset = 0;
        limit = 10;
        filter.stockSold = {
            $gt: 0
        };
        sortField = {
            stockSold: -1
        };
    } else {
        filter.category = categoryId;
    }

    return products
        .count(filter)
        .then((totalProducts) => {
            productsCount = totalProducts;
            return products
                .find(filter, {
                    name: 1,
                    price: 1,
                    discountedPrice: 1,
                    promotionalPrice: 1,
                    image: 1,
                    description: 1,
                    unit: 1,
                    quantityInUnit: 1,
                    stockAvailable: 1,
                    isAgeRestricted: 1,
                    stockSold: 1,
                    order: 1,
                })
                .sort(sortField)
                .skip(offset)
                .limit(limit)
                .lean();
        })
        .then((productsFound) => {
            if (productsFound && productsFound.length) {
                productsFound.forEach((product) => {
                    product.price = product.price;
                    product.promotionalPrice = product.promotionalPrice || 0;
                    product.discountedPrice = product.discountedPrice || 0;
                    product.image =
                        typeof product.image === "string" ?
                            product.image || "" :
                            product.image[0];

                    if (product.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg') {
                        product.image = 'https://drive.google.com/uc?export=download&id=1WyygI3FR9LkVlcSQOYtSts_6LPG7bB4p';
                    }

                    product.description = product.description || "";
                });
            }
            return responseModule.successResponse(res, {
                success: 1,
                message: "Products list fetched successfully.",
                data: {
                    productsCount,
                    productsFound,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: 30024
            });
        });
};

/* **************************************************** Fetch Products Details *********************************************************/
let getProductDetails = (req, res, next) => {
    let productId = req.params.productId,
        imagesArray = [],
        weekDay = req.query.weekDay || "",
        timeZone = req.query.timeZone ? _.trim(req.query.timeZone) : "Asia/Karachi",
        image = "",
        filterObject = {};

    if (productId.match(/^[0-9a-fA-F]{24}$/)) {
        filterObject = {
            _id: productId
        };
    } else {
        filterObject = {
            $or: [{
                alias: new RegExp(["^", productId, "$"].join(""), "i")
            },
            {
                alias: productId
            },
            ],
        };
    }

    return products
        .findOne({
            $or: [filterObject],
            isArchive: false
        }, {
            name: 1,
            price: 1,
            discountedPrice: 1,
            promotionalPrice: 1,
            image: 1,
            description: 1,
            sideOptions: 1,
            unit: 1,
            quantityInUnit: 1,
            stockAvailable: 1,
            isAgeRestricted: 1,
        })
        .populate({
            path: "merchant",
            select: "merchantData.name merchantData.phoneNumber merchantData.address merchantData.merchantTypeId merchantData.logoImage merchantData.endHours merchantData.endMinutes merchantData.isAllowPreOrder merchantData.timings",
            populate: {
                path: "merchantData.merchantTypeId",
                model: "merchantTypes"
            },
        })
        .lean()
        .then((productFound) => {
            if (!productFound) {
                return next({
                    msgCode: 30026
                });
            }
            if (productFound.sideOptions.length) {
                productFound.sideOptions.forEach((sideOption, index) => {
                    _.remove(sideOption.options, {
                        isArchive: true,
                    });
                    if (sideOption.options.length === 0) {
                        productFound.sideOptions.splice(index, 1);
                    }
                });
            }

            if (productFound && productFound.image) {
                if (typeof productFound.image === "string") {

                    if (productFound.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg' || productFound.image == '') {
                        productFound.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                    }

                    imagesArray.push(productFound.image);
                    image = productFound.image || "";
                } else {
                    productFound.image.forEach((element) => {

                        if (element == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg' || element == '') {
                            element = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
                        }
                        imagesArray.push(element);
                    });
                    image = productFound.image[0] || "";
                }
            }

            let endTime = {
                hour: productFound.merchant.merchantData &&
                    productFound.merchant.merchantData.endHours ?
                    productFound.merchant.merchantData.endHours : 0,
                minutes: productFound.merchant.merchantData &&
                    productFound.merchant.merchantData.endHours ?
                    productFound.merchant.merchantData.endMinutes : 0,
            },
                startTime = {
                    hour: productFound.merchant.merchantData &&
                        productFound.merchant.merchantData.startHours ?
                        productFound.merchant.merchantData.startHours : 0,
                    minutes: productFound.merchant.merchantData &&
                        productFound.merchant.merchantData.startMinutes ?
                        productFound.merchant.merchantData.startMinutes : 0,
                },
                weekDayName = "",
                isMerchantClose = false;

            if (
                productFound.merchant.merchantData &&
                productFound.merchant.merchantData.timings
            ) {
                let timings = productFound.merchant.merchantData.timings;
                if (timings.customDaysFlag) {
                    if (timings.daysTiming) {
                        let dayTimings = timings.daysTiming;
                        let weekTime = _.find(dayTimings, (dayTime) => {
                            return dayTime.day === weekDay && dayTime.enabled === true;
                        });
                        if (weekTime) {
                            endTime.hour =
                                weekTime.timings && weekTime.timings.closingHour ?
                                    weekTime.timings.closingHour :
                                    0;
                            endTime.minutes =
                                weekTime.timings && weekTime.timings.closingMin ?
                                    weekTime.timings.closingMin :
                                    0;

                            startTime.hour =
                                weekTime.timings && weekTime.timings.openingHour ?
                                    weekTime.timings.openingHour :
                                    0;
                            startTime.minutes =
                                weekTime.timings && weekTime.timings.openingMin ?
                                    weekTime.timings.openingMin :
                                    0;
                            let currentDate = moment.utc().tz(timeZone);

                            if (
                                moment
                                    .utc({
                                        hour: endTime.hour,
                                        minutes: endTime.minutes,
                                    })
                                    .tz(timeZone)
                                    .unix() <
                                moment
                                    .utc({
                                        hour: currentDate.hours(),
                                        minutes: currentDate.minutes(),
                                    })
                                    .tz(timeZone)
                                    .unix()
                            ) {
                                let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                    return dayTime.enabled === true;
                                }),
                                    weekDayIndex = 0;
                                for (let i = 0; i < weekdaysArray.length; i++) {
                                    if (weekdaysArray[i].day === weekDay) {
                                        weekDayName =
                                            weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                                weekdaysArray[i + 1].day +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                        break;
                                    }
                                }
                                if (_.trim(weekDayName) === "N/A") {
                                    weekDayName =
                                        weekdaysArray[0] && weekdaysArray[0].day ?
                                            weekdaysArray[0].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                }
                                if (_.trim(weekDayName) === "") {
                                    for (let i = 0; i < dayTimings.length; i++) {
                                        if (dayTimings[i].day === weekDay) {
                                            weekDayIndex = i;
                                            break;
                                        }
                                    }
                                    for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                        if (dayTimings[i].enabled === true) {
                                            weekDayName =
                                                dayTimings[i] && dayTimings[i].day ?
                                                    dayTimings[i].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                }
                                if (_.trim(weekDayName) === "") {
                                    weekDayName =
                                        weekdaysArray[0] && weekdaysArray[0].day ?
                                            weekdaysArray[0].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                }

                                isMerchantClose = true;
                            } else if (
                                moment
                                    .utc({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes,
                                    })
                                    .tz(timeZone)
                                    .unix() >
                                moment
                                    .utc({
                                        hour: currentDate.hours(),
                                        minutes: currentDate.minutes(),
                                    })
                                    .tz(timeZone)
                                    .unix()
                            ) {
                                let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                    return dayTime.enabled === true;
                                }),
                                    weekDayIndex = 0,
                                    getCurrentDay = moment().isoWeekday(),
                                    days = [
                                        "Monday",
                                        "Tuesday",
                                        "Wednesday",
                                        "Thursday",
                                        "Friday",
                                        "Saturday",
                                        "Sunday",
                                    ];
                                for (let i = 0; i < weekdaysArray.length; i++) {
                                    if (weekdaysArray[i].day === weekDay) {
                                        if (days[getCurrentDay - 1] === weekDay) {
                                            weekDayName =
                                                "Today" +
                                                " " +
                                                moment({
                                                    hour: startTime.hour,
                                                    minutes: startTime.minutes,
                                                }).format("hh:mm a");
                                            break;
                                        } else {
                                            weekDayName =
                                                weekdaysArray[i] && weekdaysArray[i].day ?
                                                    weekdaysArray[i].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                }
                                if (_.trim(weekDayName) === "N/A") {
                                    // if (days[getCurrentDay - 1] === weekDay) {
                                    //     weekDayName = 'Today' + ' ' + moment({ hour: startTime.hour, minutes: startTime.minutes }).format('hh:mm a');
                                    //     // break;
                                    // } else {
                                    weekDayName =
                                        weekdaysArray[0] && weekdaysArray[0].day ?
                                            weekdaysArray[0].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                    // break;
                                    // }
                                }

                                if (_.trim(weekDayName) === "") {
                                    for (let i = 0; i < dayTimings.length; i++) {
                                        if (dayTimings[i].day === weekDay) {
                                            weekDayIndex = i;
                                            break;
                                        }
                                    }
                                    for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                        if (dayTimings[i].enabled === true) {
                                            weekDayName =
                                                dayTimings[i] && dayTimings[i].day ?
                                                    dayTimings[i].day +
                                                    " " +
                                                    moment({
                                                        hour: startTime.hour,
                                                        minutes: startTime.minutes,
                                                    }).format("hh:mm a") || "N/A" :
                                                    "N/A";
                                            break;
                                        }
                                    }
                                }
                                if (_.trim(weekDayName) === "") {
                                    weekDayName =
                                        weekdaysArray[0] && weekdaysArray[0].day ?
                                            weekdaysArray[0].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                }

                                isMerchantClose = true;
                            }
                        } else {
                            let dayTimings = timings.daysTiming,
                                weekDayIndex = 0;
                            let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                                return dayTime.enabled === true;
                            });
                            for (let i = 0; i < weekdaysArray.length; i++) {
                                if (weekdaysArray[i].day === weekDay) {
                                    weekDayName =
                                        weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                            weekdaysArray[i + 1].day +
                                            " " +
                                            moment({
                                                hour: weekdaysArray[i + 1].timings.openingHour,
                                                minutes: weekdaysArray[i + 1].timings.openingMin,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                    break;
                                }
                            }
                            if (_.trim(weekDayName) === "N/A") {
                                weekDayName =
                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                        weekdaysArray[0].day +
                                        " " +
                                        moment({
                                            hour: weekdaysArray[0].timings.openingHour,
                                            minutes: weekdaysArray[0].timings.openingMin,
                                        }).format("hh:mm a") || "N/A" :
                                        "N/A";
                            }
                            if (_.trim(weekDayName) === "") {
                                for (let i = 0; i < dayTimings.length; i++) {
                                    if (dayTimings[i].day === weekDay) {
                                        weekDayIndex = i;
                                        break;
                                    }
                                }
                                for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                    if (dayTimings[i].enabled === true) {
                                        weekDayName =
                                            dayTimings[i] && dayTimings[i].day ?
                                                dayTimings[i].day +
                                                " " +
                                                moment({
                                                    hour: dayTimings[i].timings.openingHour,
                                                    minutes: dayTimings[i].timings.openingMin,
                                                }).format("hh:mm a") || "N/A" :
                                                "N/A";
                                        break;
                                    }
                                }
                            }
                            if (_.trim(weekDayName) === "") {
                                weekDayName =
                                    weekdaysArray[0] && weekdaysArray[0].day ?
                                        weekdaysArray[0].day +
                                        " " +
                                        moment({
                                            hour: weekdaysArray[0].timings.openingHour,
                                            minutes: weekdaysArray[0].timings.openingMin,
                                        }).format("hh:mm a") || "N/A" :
                                        "N/A";
                            }
                            isMerchantClose = true;
                        }
                    }
                } else {
                    endTime.hour =
                        timings.defaultTimings && timings.defaultTimings.closingHour ?
                            timings.defaultTimings.closingHour :
                            0;
                    endTime.minutes =
                        timings.defaultTimings && timings.defaultTimings.closingMin ?
                            timings.defaultTimings.closingMin :
                            0;

                    startTime.hour =
                        timings.defaultTimings && timings.defaultTimings.openingHour ?
                            timings.defaultTimings.openingHour :
                            0;
                    startTime.minutes =
                        timings.defaultTimings && timings.defaultTimings.openingMin ?
                            timings.defaultTimings.openingMin :
                            0;

                    let currentDate = moment.utc().tz(timeZone),
                        weekDayIndex = 0,
                        dayTimings = timings.daysTiming;

                    if (
                        moment
                            .utc({
                                hour: endTime.hour,
                                minutes: endTime.minutes,
                            })
                            .tz(timeZone)
                            .unix() <
                        moment
                            .utc({
                                hour: currentDate.hours(),
                                minutes: currentDate.minutes(),
                            })
                            .tz(timeZone)
                            .unix()
                    ) {
                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                            return dayTime.enabled === true;
                        });
                        for (let i = 0; i < weekdaysArray.length; i++) {
                            if (weekdaysArray[i].day === weekDay) {
                                weekDayName =
                                    weekdaysArray[i + 1] && weekdaysArray[i + 1].day ?
                                        weekdaysArray[i + 1].day +
                                        " " +
                                        moment({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        }).format("hh:mm a") || "N/A" :
                                        "N/A";
                                break;
                            }
                        }
                        if (_.trim(weekDayName) === "N/A") {
                            weekDayName =
                                weekdaysArray[0] && weekdaysArray[0].day ?
                                    weekdaysArray[0].day +
                                    " " +
                                    moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes,
                                    }).format("hh:mm a") || "N/A" :
                                    "N/A";
                        }
                        if (_.trim(weekDayName) === "") {
                            for (let i = 0; i < dayTimings.length; i++) {
                                if (dayTimings[i].day === weekDay) {
                                    weekDayIndex = i;
                                    break;
                                }
                            }
                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                if (dayTimings[i].enabled === true) {
                                    weekDayName =
                                        dayTimings[i] && dayTimings[i].day ?
                                            dayTimings[i].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === "") {
                            weekDayName =
                                weekdaysArray[0] && weekdaysArray[0].day ?
                                    weekdaysArray[0].day +
                                    " " +
                                    moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes,
                                    }).format("hh:mm a") || "N/A" :
                                    "N/A";
                        }

                        isMerchantClose = true;
                    } else if (
                        moment
                            .utc({
                                hour: startTime.hour,
                                minutes: startTime.minutes,
                            })
                            .tz(timeZone)
                            .unix() >
                        moment
                            .utc({
                                hour: currentDate.hours(),
                                minutes: currentDate.minutes(),
                            })
                            .tz(timeZone)
                            .unix()
                    ) {
                        let weekdaysArray = _.filter(dayTimings, (dayTime) => {
                            return dayTime.enabled === true;
                        }),
                            weekDayIndex = 0,
                            getCurrentDay = moment().isoWeekday(),
                            days = [
                                "Monday",
                                "Tuesday",
                                "Wednesday",
                                "Thursday",
                                "Friday",
                                "Saturday",
                                "Sunday",
                            ];
                        for (let i = 0; i < weekdaysArray.length; i++) {
                            if (weekdaysArray[i].day === weekDay) {
                                if (
                                    days[getCurrentDay - 1] === weekDay &&
                                    weekdaysArray[i].enabled === true
                                ) {
                                    weekDayName =
                                        "Today" +
                                        " " +
                                        moment({
                                            hour: startTime.hour,
                                            minutes: startTime.minutes,
                                        }).format("hh:mm a");
                                    break;
                                } else {
                                    weekDayName =
                                        weekdaysArray[i] && weekdaysArray[i].day ?
                                            weekdaysArray[i].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === "N/A") {
                            weekDayName =
                                weekdaysArray[0] && weekdaysArray[0].day ?
                                    weekdaysArray[0].day +
                                    " " +
                                    moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes,
                                    }).format("hh:mm a") || "N/A" :
                                    "N/A";
                        }

                        if (_.trim(weekDayName) === "") {
                            for (let i = 0; i < dayTimings.length; i++) {
                                if (dayTimings[i].day === weekDay) {
                                    weekDayIndex = i;
                                    break;
                                }
                            }
                            for (let i = weekDayIndex; i < dayTimings.length; i++) {
                                if (dayTimings[i].enabled === true) {
                                    weekDayName =
                                        dayTimings[i] && dayTimings[i].day ?
                                            dayTimings[i].day +
                                            " " +
                                            moment({
                                                hour: startTime.hour,
                                                minutes: startTime.minutes,
                                            }).format("hh:mm a") || "N/A" :
                                            "N/A";
                                    break;
                                }
                            }
                        }
                        if (_.trim(weekDayName) === "") {
                            weekDayName =
                                weekdaysArray[0] && weekdaysArray[0].day ?
                                    weekdaysArray[0].day +
                                    " " +
                                    moment({
                                        hour: startTime.hour,
                                        minutes: startTime.minutes,
                                    }).format("hh:mm a") || "N/A" :
                                    "N/A";
                        }

                        isMerchantClose = true;
                    }
                }
            }

            let endTimeFormat = "Open";
            if (
                (endTime.hour > 0 || endTime.hour !== "") &&
                (endTime.minutes > 0 || endTime.minutes !== "")
            ) {
                endTimeFormat =
                    "Order until " +
                    moment({
                        hour: endTime.hour,
                        minutes: endTime.minutes,
                    }).format("hh:mm A");
            }

            if (productFound.image == 'https://infinitystaging.s3.me-south-1.amazonaws.com/default-avatar-profile-vector-user-profile-default-avatar-profile-vector-user-profile-profile-179376714.jpeg' || productFound.image == '') {
                productFound.image = 'https://infinitystaging.s3.me-south-1.amazonaws.com/Empty-Product.png';
            } else {
                productFound.image = image;
            }

            productFound.imagesArray = imagesArray || [];
            productFound.merchant.endTime = endTimeFormat;
            productFound.merchant.logoImage =
                (productFound.merchant &&
                    productFound.merchant.merchantData &&
                    productFound.merchant.merchantData.logoImage) ||
                "";
            productFound.description = productFound.description || "";
            productFound.merchant.name =
                productFound.merchant && productFound.merchant.merchantData ?
                    productFound.merchant.merchantData.name :
                    "";
            productFound.merchant.isMerchantClose = false;
            productFound.merchant.phoneNumber =
                productFound.merchant && productFound.merchant.merchantData ?
                    productFound.merchant.merchantData.phoneNumber || "" :
                    "";
            productFound.merchant.isPreOrder =
                productFound.merchant && productFound.merchant.merchantData ?
                    productFound.merchant.merchantData.isAllowPreOrder || false :
                    false;
            productFound.merchant.address =
                productFound.merchant && productFound.merchant.merchantData ?
                    productFound.merchant.merchantData.address :
                    "";
            productFound.merchant.merchantTypeName = "";
            productFound.merchant.merchantTypeId = "";
            delete productFound.merchant.merchantData;

            return responseModule.successResponse(res, {
                success: 1,
                message: "Product details fetched successfully.",
                data: {
                    productFound,
                },
            });
        })
        .catch((err) => {
            console.log(err);
            return next({
                msgCode: 30027
            });
        });
};

let getPromotionProducts = (req, res, next) => {
    let promotionId = req.params.promotionId,
        searchProduct = req.query.searchProduct || "",
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 10,
        promotionData = {};

    return promotions
        .findOne({
            _id: promotionId,
            status: 1,
            startDate: {
                $lte: moment().unix()
            },
            endDate: {
                $gte: moment().unix()
            },
        })
        .populate({
            path: "merchant",
            select: "merchantData.name"
        })
        .then((promotionFound) => {
            if (!promotionFound) {
                throw {
                    msgCode: 30028
                };
            }
            promotionData = promotionFound;
            return products
                .find({
                    name: {
                        $regex: searchProduct,
                        $options: "i"
                    },
                    promotionId: promotionId,
                }, {
                    name: 1,
                    price: 1,
                    discountedPrice: 1,
                    promotionalPrice: 1,
                    image: 1,
                    description: 1,
                    unit: 1,
                    quantityInUnit: 1,
                    stockAvailable: 1,
                    isAgeRestricted: 1,
                })
                .sort({
                    name: 1
                })
                .skip(offset)
                .limit(limit)
                .lean();
        })
        .then((productsFound) => {
            if (productsFound && productsFound.length) {
                productsFound.forEach((product) => {
                    product.price = product.price || 0;
                    product.discountedPrice = product.discountedPrice || 0;
                    product.promotionalPrice = product.promotionalPrice || 0;
                    product.image = product.image || "";
                    product.description = product.description || "";
                });
            }

            return responseModule.successResponse(res, {
                success: 1,
                message: "Promotion products fetched successfully.",
                data: {
                    merchantDetails: {
                        _id: promotionData.merchant ? promotionData.merchant._id : "",
                        name: promotionData.merchant ?
                            promotionData.merchant.merchantData ?
                                promotionData.merchant.merchantData.name :
                                "" : "",
                    },
                    productsFound,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: err.msgCode || 30029
            });
        });
};

let getPromotionProductsOfMerchant = (req, res, next) => {
    let merchantId = req.params.merchantId,
        merchantRecord = req.merchantDetails,
        searchProduct = req.query.productName || "",
        offset = parseInt(req.query.offset) || 0,
        limit = parseInt(req.query.limit) || 10,
        merchantDetails = {
            _id: merchantRecord ? merchantRecord._id : "",
            name: merchantRecord ?
                merchantRecord.merchantData ?
                    merchantRecord.merchantData.name :
                    "" : "",
        };

    return promotions
        .find({
            merchant: merchantId,
            status: 1,
            startDate: {
                $lte: moment().unix()
            },
            endDate: {
                $gte: moment().unix()
            },
        })
        .then((promotionsFound) => {
            if (promotionsFound && promotionsFound.length) {
                return products
                    .find({
                        name: {
                            $regex: searchProduct,
                            $options: "i"
                        },
                        promotionId: promotionsFound.map((promotion) => {
                            return promotion._id;
                        }),
                    }, {
                        name: 1,
                        price: 1,
                        discountedPrice: 1,
                        promotionalPrice: 1,
                        image: 1,
                        description: 1,
                        unit: 1,
                        quantityInUnit: 1,
                        stockAvailable: 1,
                        isAgeRestricted: 1,
                    })
                    .sort({
                        name: 1
                    })
                    .skip(offset)
                    .limit(limit)
                    .lean()

                    .then((productsFound) => {
                        if (productsFound && productsFound.length) {
                            productsFound.forEach((product) => {
                                product.price = product.price || 0;
                                product.discountedPrice = product.discountedPrice || 0;
                                product.promotionalPrice = product.promotionalPrice || 0;
                                product.image =
                                    typeof product.image === "string" ?
                                        product.image || "" :
                                        product.image[0];
                                product.description = product.description || "";
                            });
                        }

                        return responseModule.successResponse(res, {
                            success: 1,
                            message: "Promotion products fetched successfully.",
                            data: {
                                merchantDetails,
                                productsFound,
                            },
                        });
                    });
            } else {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Promotion products fetched successfully.",
                    data: {
                        merchantDetails,
                        productsFound: [],
                    },
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 30029
            });
        });
};

let changePwd = (req, res, next) => {
    const userId = _.trim(req.user._id);

    accounts
        .findOne({
            _id: userId
        })
        .then((userLoaded) => {
            let candidatePassword = _.trim(req.body.currentPassword);
            let newPassord = _.trim(req.body.newPassword);

            userLoaded.comparePassword(candidatePassword, "admin", (err, isMatch) => {
                if (!isMatch) {
                    return responseModule.errorResponse(
                        res,
                        "Current Password is incorrect"
                    );
                } else {
                    userLoaded.adminData.password = newPassord;
                    userLoaded.save((err) => {
                        if (err) {
                            throw {
                                msgCode: 90008
                            };
                        } else {
                            return responseModule.successResponse(res, {
                                success: 1,
                                message: "Password Change successful.",
                                data: {
                                    success: 1
                                },
                            });
                        }
                    });
                }
            });
        })
        .catch((err) => {
            return next(err);
        });
};

let updateDateOfBirth = async (req, res, next) => {
    try {
        const dob = parseInt(req.body.dob) || 0;

        if (dob === 0) {
            throw {
                msgCode: 30037
            };
        }

        let settingFound = await settings.findOne({});

        if (
            !(
                dob <
                moment().subtract(settingFound.ageForProductRestriction, "years").unix()
            )
        ) {
            throw {
                msgCode: 30039
            };
        }

        let dobUpdated = await accounts.findOneAndUpdate({
            _id: req.user._id
        }, {
            $set: {
                "userData.dob": dob,
                "userData.isNewAgeDocumentProvided": false,
            },
        }, {
            new: true
        });

        if (dobUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: "Date of birth updated successfully.",
                data: {},
            });
        } else {
            throw {
                msgCode: 30038
            };
        }
    } catch (err) {
        return next({
            msgCode: err.msgCode || 30038
        });
    }
};

let updateDateOfBirthDocs = async (req, res, next) => {
    try {
        const ageVerificationFront = _.trim(req.body.ageVerificationFront) || null,
            ageVerificationBack = _.trim(req.body.ageVerificationBack) || null;

        let updateFields = {
            "userData.isNewAgeDocumentProvided": true,
        };

        if (ageVerificationFront) {
            Object.assign(updateFields, {
                "userData.documents.ageVerificationFront": ageVerificationFront,
            });
        }

        if (ageVerificationBack) {
            Object.assign(updateFields, {
                "userData.documents.ageVerificationBack": ageVerificationBack,
            });
        }

        let dobDocsUpdated = await accounts.findOneAndUpdate({
            _id: req.user._id
        }, {
            $set: updateFields
        }, {
            new: true
        });

        if (dobDocsUpdated) {
            return responseModule.successResponse(res, {
                success: 1,
                message: "Date of birth document updated successfully.",
                data: {},
            });
        } else {
            throw {
                msgCode: 30040
            };
        }
    } catch (err) {
        return next({
            msgCode: err.msgCode || 30040
        });
    }
};

let getUserPromoCodes = async (req, res, next) => {
    try {
        let offset = req.body.offset ? parseInt(req.body.offset) : 0,
            limit = req.body.limit ? parseInt(req.body.limit) : 20;

        let currentDate = moment().utc().unix(),
            promoExpiry = moment().subtract(14, "days").utc().unix();

        let filters = {
            expiryDate: {
                $gte: promoExpiry
            },
            isHidden: false,
            status: 1,
            $or: [{
                applicantType: 0
            }, {
                applicantType: 4
            }],
        };

        let isOrderPosted = await orders.findOne({
            userId: req.user._id,
            status: {
                $gte: 1,
                $lte: 6
            },
        });
        if (!isOrderPosted) {
            filters.$or = [{
                applicantType: 0
            },
            {
                applicantType: 1
            },
            {
                applicantType: 4
            },
            ];
        } else {
            // let lastCompletedOrder = await orders.findOne({
            //     userId: req.user._id,
            //     status: { $eq: 7 }
            // }).sort({ 'orderDateTimes.endTime': 1, expiryDate: -1 });
            // if (lastCompletedOrder) {
            //     filters.$or = [{ applicantType: 0 }, { applicantType: 4 }, { applicantType: 2, lastOrderAmount: { $lte: lastCompletedOrder.amounts.totalAmount } }];
            // }

            let totalOrderAmount = await orders.aggregate([{
                $match: {
                    userId: req.user._id,
                    status: {
                        $eq: 7
                    }
                }
            },
            {
                $group: {
                    _id: null,
                    amount: {
                        $sum: "$amounts.promoCodeDiscount"
                    }
                },
            },
            ]);

            if (
                totalOrderAmount &&
                totalOrderAmount.length > 0 &&
                totalOrderAmount[0].amount > 0
            ) {
                filters.$or = [{
                    applicantType: 0
                },
                {
                    applicantType: 4
                },
                {
                    applicantType: 3,
                    lastOrderAmount: {
                        $lte: totalOrderAmount[0].amount
                    },
                },
                ];
            }
        }

        let userPromoCodes = await promoCodes
            .find(filters)
            .skip(offset)
            .limit(limit)
            .lean()
            .sort({
                status: 1,
                expiryDate: -1,
            });
        let formattedPromoCodes = [];
        for (let i = 0; i < userPromoCodes.length; i++) {
            let promoCode = userPromoCodes[i];

            let isPromoAvailed = await userPromos.findOne({
                userId: req.user._id,
                promoCodeId: promoCode._id,
            });

            formattedPromoCodes.push({
                _id: promoCode._id,
                code: promoCode.code,
                name: promoCode.name,
                startDate: promoCode.startDate,
                expiryDate: promoCode.expiryDate,
                percentage: promoCode.percentage,
                maxDiscount: promoCode.maxDiscount,
                promoType: promoCode.promoType,
                promoText: promoCode.promoText,
                promoImage: promoCode.image,
                applicantType: promoCode.applicantType,
                isAdded: isPromoAvailed &&
                    isPromoAvailed.usedCount >= promoCode.numberOfApplications ?
                    true : false,
                isExpired: currentDate > promoCode.expiryDate ? true : false,
            });
        }

        let promoCodesCount = await promoCodes.count(filters);

        return responseModule.successResponse(res, {
            success: 1,
            message: "Promocodes fetched successfully.",
            data: {
                promoCodes: formattedPromoCodes,
                totalCount: promoCodesCount,
            },
        });
    } catch (err) {
        winston.error(err);
        logController.createLog(
            "error",
            "high",
            "Error occurred while fetching promocodes.",
            "user",
            "", {
            err: JSON.stringify(err)
        },
            req.clientIp
        );
        return next({
            msgCode: 30041
        });
    }
};

let isValidPromoCode = async (req, res, next) => {
    try {
        let filters = {};
        if (req.body.hasOwnProperty("promoCodeId")) {
            filters._id = _.trim(req.body.promoCodeId);
        } else if (req.body.hasOwnProperty("promoCode")) {
            filters.code = _.trim(req.body.promoCode);
        }

        let isPromoCodeExists = await promoCodes
            .findOne(filters)
            .sort({
                createdAt: -1
            });

        if (isPromoCodeExists) {
            req.userPromoCode = await userPromos.findOne({
                userId: req.user._id,
                promoCodeId: isPromoCodeExists._id,
            });
            req.promoCode = isPromoCodeExists;
            return next();
        } else {
            req.session.promoCode = null;
            return next({
                msgCode: 30043
            });
        }
    } catch (err) {
        req.session.promoCode = null;
        winston.error(err);
        logController.createLog(
            "error",
            "high",
            "Error occurred while validating promocode.",
            "user",
            "", {
            err: JSON.stringify(err)
        },
            req.clientIp
        );
        return next({
            msgCode: 30042
        });
    }
};

let isAllowedToUserToAvailPromoCode = async (req, res, next) => {
    try {
        let currentDate = moment().utc().unix();

        if (req.promoCode.startDate > currentDate) {
            return next({
                msgCode: 30045
            });
        }

        if (req.promoCode.expiryDate < currentDate || req.promoCode.status >= 2) {
            return next({
                msgCode: 30046
            });
        }

        if (req.promoCode.status === 0) {
            return next({
                msgCode: 30050
            });
        }

        if (req.promoCode.applicantType === 1) {
            // Check For new Users
            let isOrderPosted = await orders.findOne({
                userId: req.user._id,
                status: {
                    $gte: 1,
                    $lte: 6
                },
            });
            if (isOrderPosted) {
                return next({
                    msgCode: 30049
                });
            }
        } else if (req.promoCode.applicantType === 2) {
            // amount spend on Last Order
            let lastCompletedOrder = await orders
                .findOne({
                    userId: req.user._id,
                    status: {
                        $eq: [7]
                    },
                })
                .sort({
                    "orderDateTimes.endTime": 1,
                    expiryDate: -1
                });
            if (
                !lastCompletedOrder ||
                (lastCompletedOrder &&
                    lastCompletedOrder.amounts.totalAmount <
                    req.promoCode.lastOrderAmount)
            ) {
                return next({
                    msgCode: 30047
                });
            }
        } else if (req.promoCode.applicantType === 3) {
            // Overall amount Spend
            let totalOrderAmount = await orders.aggregate([
                // { $match: { 'userId': req.user._id } }
                {
                    $match: {
                        userId: req.user._id
                    },
                    status: {
                        $in: [4, 5]
                    }
                },
                {
                    $group: {
                        _id: null,
                        amount: {
                            $sum: "$amounts.promoCodeDiscount"
                        }
                    },
                },
            ]);

            console.log(totalOrderAmount);

            if (
                totalOrderAmount &&
                totalOrderAmount.length > 0 &&
                totalOrderAmount[0].amount < req.promoCode.lastOrderAmount
            ) {
                return next({
                    msgCode: 30047
                });
            }
        }

        if (req.userPromoCode) {
            if (req.userPromoCode.usedCount < req.promoCode.numberOfApplications) {
                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Promocode added successfully.",
                    data: {
                        isPromoAdded: true,
                        promoCode: {
                            _id: req.promoCode._id,
                            code: req.promoCode.code,
                            name: req.promoCode.name,
                            startDate: req.promoCode.startDate,
                            expiryDate: req.promoCode.expiryDate,
                            percentage: req.promoCode.percentage,
                            maxDiscount: req.promoCode.maxDiscount,
                            promoType: req.promoCode.promoType,
                            promoText: req.promoCode.promoText,
                            promoImage: req.promoCode.image,
                            applicantType: req.promoCode.applicantType,
                            isAdded: req.userPromoCode.usedCount.usedCount >=
                                req.promoCode.numberOfApplications ?
                                true : false,
                            isExpired: moment().utc().unix() > req.promoCode.expiryDate ? true : false,
                        },
                    },
                });
            } else {
                return next({
                    msgCode: 30048
                });
            }
        } else {
            return next();
        }
    } catch (err) {
        winston.error(err);
        logController.createLog(
            "error",
            "high",
            "Error occurred while validating promocode.",
            "user",
            "", {
            err: JSON.stringify(err)
        },
            req.clientIp
        );
        return next({
            msgCode: 30042
        });
    }
};

let addUserPromoCode = async (req, res, next) => {
    try {
        let userPromo = {
            usedCount: 0,
            promoCodeId: req.promoCode._id,
            userId: req.user._id,
        };

        let addUserPromo = await userPromos.findOneAndUpdate({
            promoCodeId: req.promoCode._id,
            userId: req.user._id,
        },
            userPromo, {
            new: true,
            upsert: true
        }
        );
        if (addUserPromo) {
            return responseModule.successResponse(res, {
                success: 1,
                message: "Promocode added successfully.",
                data: {
                    isPromoAdded: true,
                    promoCode: {
                        _id: req.promoCode._id,
                        code: req.promoCode.code,
                        name: req.promoCode.name,
                        startDate: req.promoCode.startDate,
                        expiryDate: req.promoCode.expiryDate,
                        percentage: req.promoCode.percentage,
                        maxDiscount: req.promoCode.maxDiscount,
                        promoType: req.promoCode.promoType,
                        promoText: req.promoCode.promoText,
                        promoImage: req.promoCode.image,
                        applicantType: req.promoCode.applicantType,
                        isAdded: addUserPromo.userId !== null &&
                            addUserPromo.usedCount >= req.promoCode.numberOfApplications ?
                            true : false,
                        isExpired: moment().utc().unix() > req.promoCode.expiryDate ? true : false,
                    },
                },
            });
        } else {
            return next({
                msgCode: 30051
            });
        }
    } catch (err) {
        winston.error(err);
        logController.createLog(
            "error",
            "high",
            "Error occurred while validating promocode.",
            "user",
            "", {
            err: JSON.stringify(err)
        },
            req.clientIp
        );
        return next({
            msgCode: 30051
        });
    }
};

let getUserAdvertismentsListings = async (req, res, next) => {
    try {
        let offset = parseInt(req.body.offset) || 0,
            limit = parseInt(req.body.limit) || 20,
            currentDate = moment().utc().unix(),
            lat = parseFloat(req.body.lat),
            long = parseFloat(req.body.long);

        let filters = {
            status: 1,
            startDate: {
                $lte: currentDate
            },
            endDate: {
                $gte: currentDate
            },
        };

        if (req.body.type) {
            filters.type = parseInt(req.body.type);
        }

        if (req.body.screensForBannerAdd) {
            let screensForBannerAdd = req.body.screensForBannerAdd;
            filters.screensForBannerAdd = {
                $in: [screensForBannerAdd],
            };
        }

        if (req.body.fullScreenAddoptions) {
            let fullScreenAddoptions = req.body.fullScreenAddoptions;
            filters.fullScreenAddoptions = {
                $in: [fullScreenAddoptions],
            };
        }

        let cityFilter = {
            isArchive: false,
            $or: [{
                areaCoordinatesPolygon: {
                    $geoIntersects: {
                        $geometry: {
                            type: "Point",
                            coordinates: [long, lat],
                        },
                    },
                },
            },
            {
                areaCoordinatesMultiPolygon: {
                    $geoIntersects: {
                        $geometry: {
                            type: "Point",
                            coordinates: [long, lat],
                        },
                    },
                },
            },
            ],
        };

        let cityFound = await cities.findOne(cityFilter);

        if (cityFound) {
            let cityIds = [cityFound._id];
            filters.cityIds = {
                $in: cityIds,
            };

            let totalRecords = await advertisement.count(filters);
            let advertisements = await advertisement
                .find(filters)
                .populate("cityIds", ["_id", "name", "address", "city", "country"])
                .sort({
                    priority: -1
                })
                .skip(offset)
                .limit(limit)
                .lean();

            return responseModule.successResponse(res, {
                success: 1,
                message: "Advertisement list fetched successfully.",
                data: {
                    advertisements: advertisements,
                    totalRecords: totalRecords,
                },
            });
        } else {
            return responseModule.successResponse(res, {
                success: 1,
                message: "Advertisement list fetched successfully.",
                data: {
                    advertisements: [],
                    totalRecords: 0,
                },
            });
        }
    } catch (err) {
        winston.error(err);
    }
};

let getCategoryAndPromotionList = (req, res, next) => {
    let type = parseInt(req.query.type) || 0,
        // merchantTypeId = _.trim(req.query.merchantTypeId) || 1,
        unixTime = moment().unix(),
        filter = {};

    if (type === 0) {
        filter = {
            startDate: {
                $lte: unixTime
            },
            endDate: {
                $gte: unixTime
            },
            status: 1,
            // type: 2
        };
    } else if (type === 1) {
        filter = {
            startDate: {
                $lte: unixTime
            },
            endDate: {
                $gte: unixTime
            },
            status: 1,
            // type: 2,
            // 'merchantTypeIds.type': merchantTypeId
        };
    }
    promotions
        .find(filter, {
            label: 1,
            image: 1,
            discountPercentage: 1,
            status: 1,
            url: 1,
        })
        .sort({
            createdAt: -1
        })
        .then((categoriesFound) => {
            if (categoriesFound) {
                console.log(categoriesFound);
                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Product/Categories list fetched successfully.",
                    data: {
                        promotions: categoriesFound,
                    },
                });
            }
        })
        .catch((err) => {
            logController.createLog(
                "error",
                "high",
                "Fetch product and categories list.",
                "merchant",
                req.user._id, {
                err
            },
                req.clientIp
            );
            return next({
                msgCode: 11043
            });
        });
};

/** ***********************************************************Fetch Address Method *************************************************************/
let fetchAddressAgainstPostalCodes = async (req, res, next) => {
    try {
        let addressArray = [];
        request(
            "https://api.getAddress.io/find/" +
            _.trim(req.query.postCode) +
            "?api-key=" +
            config.getAddressApiKey,
            (error, response, body) => {
                let bodyStructure = JSON.parse(body);
                if (
                    bodyStructure &&
                    bodyStructure.addresses &&
                    bodyStructure.addresses.length
                ) {
                    bodyStructure.addresses.forEach((element) => {
                        let trimmedElement = element
                            .replace(" , ", "")
                            .replace(", ,", "")
                            .replace(", , ,", "")
                            .replace(", , , ,", "")
                            .replace(",,", ",")
                            .replace(" ,", "")
                            .trim();
                        trimmedElement = trimmedElement.replace(/,\s*$/, "");
                        addressArray.push(trimmedElement);
                    });
                }
                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Address fetch successfully.",
                    data: {
                        addresses: addressArray,
                        latitude: (bodyStructure && bodyStructure.latitude) || 0,
                        longitude: (bodyStructure && bodyStructure.longitude) || 0,
                    },
                });
            }
        );
    } catch (err) {
        console.log(err);
        // logController.createLog(req.url, req.body, req.user ? req.user._id : null, req.user ? req.user.accountType : 0, 1, err);
        return next({
            msgCode: 30053
        });
    }
};

let setContactData = async (req, res, next) => {
    try {
        let name = req.body.name ? _.trim(req.body.name) : "",
            email = req.body.email ? _.trim(req.body.email) : "",
            message = req.body.message ? _.trim(req.body.message) : "",
            userType = req.body.userType ? _.trim(req.body.userType) : "";

        let contactDataObject = new contactDataModel({
            name,
            email,
            userType,
            message,
        });

        await contactDataObject.save();

        return responseModule.successResponse(res, {
            success: 1,
            message: "Contact data saved successfully.",
            data: {},
        });
    } catch (err) {
        console.log(err);
        // logController.createLog(req.url, req.body, req.user ? req.user._id : null, req.user ? req.user.accountType : 0, 1, err);
        return next({
            msgCode: 20054
        });
    }
};

let appleLogIn = async (req, res, next) => {
    try {
        req.body.userType = "user";
        if (req.body.hasOwnProperty("email") && _.trim(req.body.email) !== "") {
            let email = _.trim(req.body.email);
            let userAccount = await accounts.findOne({
                email: email,
                isUser: true
            }, {
                _id: 1
            });
            if (userAccount) {
                await accounts.update({
                    userData: {
                        isAppleAccount: true,
                        appleId: _.trim(req.body.appleId),
                    },
                }, {
                    _id: userAccount._id
                });
                req.logIn(userAccount, (err) => {
                    if (err) {
                        logController.createLog(
                            "error",
                            "high",
                            "Error in facebook login",
                            "user",
                            "", {
                            err
                        },
                            req.clientIp
                        );
                        return next({
                            msgCode: 20024
                        });
                    }
                    return next();
                });
            } else {
                let UserData = {
                    firstName: _.trim(req.body.firstName),
                    lastName: _.trim(req.body.lastName),
                    profileImage: "",
                    userType: "user",
                    password: "",
                    phonePrefix: "",
                    phoneNumber: "",
                    deviceToken: _.trim(req.body.deviceType),
                    deviceType: _.trim(req.body.deviceType),
                    name: _.trim(req.body.firstName) + " " + _.trim(req.body.lastName),
                    isBlocked: false,
                    isAppleAccount: true,
                    appleId: _.trim(req.body.appleId),
                };

                userAccount = await new accounts({
                    email: _.trim(req.body.email),
                    isUser: true,
                    isSP: false,
                    isAdmin: false,
                    isMerchant: false,
                    userData: UserData,
                }).save();

                req.logIn(userAccount, (err) => {
                    if (err) {
                        logController.createLog(
                            "error",
                            "high",
                            "Error in facebook login",
                            "user",
                            "", {
                            err
                        },
                            req.clientIp
                        );
                        return next({
                            msgCode: 20024
                        });
                    }
                    return next();
                });
            }
        } else if (
            req.body.hasOwnProperty("appleId") &&
            _.trim(req.body.appleId) !== ""
        ) {
            let appleId = _.trim(req.body.appleId);
            let userAccount = await accounts.findOne({
                "userData.appleId": appleId
            });
            if (userAccount) {
                req.logIn(userAccount, (err) => {
                    if (err) {
                        logController.createLog(
                            "error",
                            "high",
                            "Error in facebook login",
                            "user",
                            "", {
                            err
                        },
                            req.clientIp
                        );
                        return next({
                            msgCode: 20024
                        });
                    }
                    return next();
                });
            } else {
                return next({
                    msgCode: 20024
                });
            }
        } else {
            return next({
                msgCode: 20024
            });
        }
    } catch (err) {
        console.log(err);
        logController.createLog(
            "error",
            "high",
            "Error in facebook login",
            "user",
            "", {
            err
        },
            req.clientIp
        );
        return next({
            msgCode: 20024
        });
    }
};

let parseGoogleData = (finalObject, data) => {
    try {
        if (data.status === "OK") {
            _.forEach(data.results, (result) => {
                if (
                    finalObject.longitude === 0.0 ||
                    finalObject.latitude === 0.0 ||
                    finalObject.primaryAddress == "" ||
                    finalObject.city == "" ||
                    finalObject.state == "" ||
                    finalObject.country == ""
                ) {
                    let addressComponent = result.address_components,
                        location = result.geometry.location,
                        formattedAddress = result.formatted_address;
                    if (location.lat && finalObject.latitude === 0.0)
                        finalObject.latitude = location.lat;
                    if (location.lng && finalObject.longitude === 0.0)
                        finalObject.longitude = location.lng;
                    if (formattedAddress && !finalObject.primaryAddress) {
                        finalObject.primaryAddress = formattedAddress;
                        finalObject.lineAddress1 = formattedAddress;
                    }

                    _.forEach(addressComponent, (addr) => {
                        let long_name = addr.long_name;
                        let short_name = addr.short_name;
                        let mtypes = addr.types,
                            type = mtypes[0];

                        if (type == "locality") {
                            finalObject.city = long_name;
                        } else if (type == "administrative_area_level_1") {
                            finalObject.state = long_name;
                        } else if (type == "country") {
                            finalObject.country = long_name;
                            finalObject.countryCode = short_name;
                        } else if (type == "postal_code") {
                            finalObject.zipCode = long_name;
                        }
                    });
                }
            });

            return finalObject;
        }
    } catch (err) {
        console.log(err);
        throw err;
    }
};

let getGooglePlaces = async (req, res, next) => {
    try {
        let latitude = parseFloat(req.body.latitude),
            longitude = parseFloat(req.body.longitude),
            finalObject = {
                latitude: 0.0,
                longitude: 0.0,
                primaryAddress: "",
                city: "",
                state: "",
                country: "",
                countryCode: "",
                zipCode: "",
                lineAddress1: "",
            };

        let requestOptions = {
            url: "https://maps.googleapis.com/maps/api/geocode/json?latlng=" +
                latitude +
                "," +
                longitude +
                "&sensor=false&key=" +
                config.googleMapsAPI +
                "&language=en",
        };

        return request.get(requestOptions, async (error, response, body) => {
            if (body) {
                let responseData = JSON.parse(body);

                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Google data fetched successfully.",
                    data: parseGoogleData(finalObject, responseData),
                });
            } else {
                return next({
                    msgCode: 20024
                });
            }
        });
    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 20024
        });
    }
};

let getSystemAvailableBanners = async (req, res, next) => {
    try {
        let filters = {
            status: {
                $eq: 1
            },
            startDate: {
                $lte: moment().unix()
            },
            endDate: {
                $gte: moment().unix()
            },
        };

        console.log(filters);

        let webBanners = await webBanner.aggregate([{
            $match: filters
        },
        {
            $sample: {
                size: 3
            }
        },
        ]);

        return responseModule.successResponse(res, {
            success: 1,
            message: "Web banner list fetched successfully.",
            data: {
                webBanners
            },
        });
    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 11200
        });
    }
};

let getWebHookResponse = async (req, res, next) => {
    try {
        console.log(
            "My logs=====",
            req.params,
            "Query",
            req.query,
            "Body",
            req.body
        );

        return responseModule.successResponse(res, {
            success: 1,
            message: "Web hook logs.",
            data: {},
        });
    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 11200
        });
    }
};

let fetchMerchantBannerImages = async (req, res, next) => {
    try {
        let id = req.params.merchantId;

        req.bannerImages = await webBanner.find({
            merchantId: id,
            status: 1
        }).lean();

        return next();

    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 11200
        });
    }
};

let fetchMerchantBannerImagesForWeb = async (req, res, next) => {
    try {
        let id = req.params.merchantId;

        console.log(id);

        let merchantId = await accounts.findOne({
            'merchantData.alias': id
        }).lean();

        console.log(merchantId);

        req.bannerImages = await webBanner.find({
            merchantId: merchantId._id,
            status: 1
        }).lean();

        return next();

    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 11200
        });
    }
};

let fetchMerchantBannerImagesInDetails = async (req, res, next) => {
    try {
        let id = merchantId =
            req.merchantsFound && req.merchantsFound.length ?
                req.merchantsFound[0]._id :
                req.params.merchantId;

        req.bannerImages = await webBanner.find({
            merchantId: id,
            status: 1
        }).lean();

        return next();

    } catch (err) {
        winston.error(err);
        return next({
            msgCode: 11200
        });
    }
};

module.exports = {
    addAddress,
    fetchAddresses,
    setAddressAsDefault,
    editAddress,
    deleteAddress,
    facebookLogIn,
    loginSuccessResponse,
    updateEmailAndPassword,
    getCitiesList,
    getMerchantTypes,
    getMerchantTypesListing,
    getMerchantsList,
    getAllMerchantsList,
    getMerchantDetails,
    getMerchantWebDetails,
    getMerchantDetailListing,
    getProductsList,
    getProductDetails,
    getPromotionProducts,
    getPromotionProductsOfMerchant,
    changePwd,
    updateDateOfBirth,
    updateDateOfBirthDocs,
    getUserPromoCodes,
    isValidPromoCode,
    isAllowedToUserToAvailPromoCode,
    addUserPromoCode,
    getUserAdvertismentsListings,
    getCategoryAndPromotionList,
    fetchAddressAgainstPostalCodes,
    setContactData,
    appleLogIn,
    getGooglePlaces,
    getSystemAvailableBanners,
    getWebHookResponse,
    fetchMerchantBannerImages,
    fetchMerchantBannerImagesForWeb,
    fetchMerchantBannerImagesInDetails
};
