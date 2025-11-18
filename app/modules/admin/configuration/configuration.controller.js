/**
 * Created by Bilal on 01/18/2018.
 */

const _ = require("lodash");
const mongoose = require("mongoose");
const asyncLib = require("async"),
    commonLib = require("../../globals/global.library"),
    jsonKeys = require("../../socketIo/socket_keys.json");
const GeneralRate = mongoose.model("settings");
const reasonsModel = mongoose.model("reasons");
const packageModel = mongoose.model("packageSizes");
const userAccounts = mongoose.model("accounts");
const orderNotificationsModel = mongoose.model("orderNotifications");
const deliveryCharges = mongoose.model("deliveryCharges"),
    winston = require("winston");
const responseModule = require("../../../../config/response");

const resultObject = {
    success: 1,
    message: "",
    data: "",
};

let getRates = (req, res, next) => {
    return GeneralRate.find({}, {
            deliveryChargesPerKm: 1,
            helplineNumber: 1,
            nearByRadiusInKm: 1,
            deliverBaseCharges: 1,
            orderRadiusInKm: 1,
            orderTimeoutInSeconds: 1,
            merchantOrderTimeoutInMins: 1,
            ageRestrictionText: 1,
            ageForProductRestriction: 1,
            driverPercentage: 1,
            vatChargesPercentage: 1,
            adminNotificationTime: 1,
            freeDeliveryBaseAmount: 1,
            pendingJobRejectionTime: 1,
            ruppesToDollarConversionRate: 1
        })
        .then((rate) => {
            if (rate && rate[0]) {
                rate = JSON.parse(JSON.stringify(rate));
                rate[0].vatCharges = rate[0].vatChargesPercentage;
                rate[0].ruppesToDollarConversionRate = rate[0] && rate[0].ruppesToDollarConversionRate || 185.50;

                resultObject.message = "General rates fetched successfully.";
                resultObject.data = {
                    rates: rate[0],
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70002,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70002,
            });
        });
};

let getIdentityDocs = (req, res, next) => {
    return GeneralRate.find({})
        .then((rate) => {
            if (rate) {
                resultObject.message = "General rates fetched successfully.";
                resultObject.data = {
                    identity: rate[0].identityDocumentTypes,
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70003,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70003,
            });
        });
};

let updateRate = (req, res, next) => {
    let filter = {
        _id: req.body._id,
    };
    if (req.body.orderTimeoutInSeconds < 15) {
        throw {
            msgCode: 70027,
        };
    }
    if (req.body.merchantOrderTimeoutInMins < 5) {
        throw {
            msgCode: 70028,
        };
    }
    let update = {
        deliveryChargesPerKm: req.body.deliveryChargesPerKm,
        helplineNumber: req.body.helplineNumber,
        nearByRadiusInKm: req.body.nearByRadiusInKm,
        deliverBaseCharges: req.body.deliverBaseCharges,
        orderRadiusInKm: req.body.orderRadiusInKm,
        orderTimeoutInSeconds: req.body.orderTimeoutInSeconds,
        merchantOrderTimeoutInMins: req.body.merchantOrderTimeoutInMins,
        ageRestrictionText: req.body.ageRestrictionText,
        ageForProductRestriction: req.body.ageForProductRestriction,
        driverPercentage: req.body.driverPercentage,
        vatChargesPercentage: req.body.vatCharges,
        adminNotificationTime: req.body.adminNotificationTime,
        pendingJobRejectionTime: req.body.pendingJobRejectionTime,
        freeDeliveryBaseAmount: req.body.freeDeliveryBaseAmount,
        ruppesToDollarConversionRate: req.body.ruppesToDollarConversionRate || 185.50
    };
    return GeneralRate.findOneAndUpdate(
            filter, {
                $set: update,
            }, {
                new: true,
            }
        )
        .then((updatedRates) => {
            if (updatedRates) {
                resultObject.message = "Settings updated successfully.";
                resultObject.data = {
                    rate: updatedRates,
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70001,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70001,
            });
        });
};

let updateIdentity = (req, res, next) => {
    let identityDocumentTypes = req.body.identity;

    identityDocumentTypes.forEach(function(item) {
        if (item._id == "" || item._id === undefined) {
            throw {
                msgCode: 70011,
            };
        }
        if (item.name == "" || item.name === undefined) {
            throw {
                msgCode: 70012,
            };
        }
    });

    return GeneralRate.update({}, {
            $set: {
                identityDocumentTypes: identityDocumentTypes,
            },
        }, {
            new: true,
        })
        .then((updatedRates) => {
            if (updatedRates) {
                resultObject.message = "Identity type updated successfully.";
                resultObject.data = {
                    rate: updatedRates,
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70004,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70004,
            });
        });
};

let addIdentity = (req, res, next) => {
    let identityName = req.body.name;
    let settingId = req.body.configId;
    let filter = {
        _id: settingId,
    };
    GeneralRate.find().then((getTotalTypes) => {
        if (getTotalTypes[0].identityDocumentTypes.length <= 9) {
            GeneralRate.findOneAndUpdate(
                    filter, {
                        $push: {
                            identityDocumentTypes: {
                                name: identityName,
                            },
                        },
                    }, {
                        new: true,
                    }
                )
                .then((updatedReason) => {
                    if (updatedReason) {
                        responseModule.successResponse(res, {
                            success: 1,
                            message: "Identity type added successfully.",
                        });
                    } else {
                        return next({
                            msgCode: 70025,
                        });
                    }
                })
                .catch((err) => {
                    return next({
                        msgCode: 70025,
                    });
                });
        } else {
            return next({
                msgCode: 70026,
            });
        }
    });
};

let getReasons = (req, res, next) => {
    const offset = parseInt(_.trim(req.params.offset)) || 0,
        limit = parseInt(_.trim(req.params.limit)) || 20,
        search = _.trim(req.body.searchText) || "";

    let filters = {
        reason: {
            $regex: search,
            $options: "i",
        },
        isArchive: false,
    };
    let totalRecords = 0;

    reasonsModel.count(filters).then((count) => {
        totalRecords = count;
        reasonsModel
            .find(filters)
            .skip(offset)
            .limit(limit)
            .then((reasons) => {
                responseModule.successResponse(res, {
                    success: 1,
                    message: "Reasons fetched successfully.",
                    data: {
                        reasons: reasons,
                        totalRecords: totalRecords,
                    },
                });
            })
            .catch((err) => {
                return next({
                    msgCode: 700015,
                });
            });
    });
};

let addReason = (req, res, next) => {
    let filters = {
        isArchive: false,
    };
    let totalReasons = 0;
    reasonsModel.count(filters).then((count) => {
        totalReasons = count;
        if (totalReasons < 4) {
            let newReason = new reasonsModel({
                type: "orderCancellation",
                userType: "sp",
                reason: req.body.reason,
            });
            return newReason
                .save()
                .then((reasonCreated) => {
                    if (reasonCreated) {
                        return responseModule.successResponse(res, {
                            success: 1,
                            message: "Reason created successfully.",
                            data: {
                                reason: reasonCreated,
                            },
                        });
                    } else {
                        throw {
                            msgCode: 70021,
                        };
                    }
                })
                .catch((err) => {
                    console.log(err);
                });
        } else {
            return next({
                msgCode: 70020,
            });
        }
    });
};
let editReason = (req, res, next) => {
    let filter = {
        _id: req.body._id,
    };
    let update = {
        reason: req.body.reason,
    };
    return reasonsModel
        .findOneAndUpdate(
            filter, {
                $set: update,
            }, {
                new: true,
            }
        )
        .then((updatedReason) => {
            if (updatedReason) {
                resultObject.message = "Reason updated successfully.";
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70023,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70023,
            });
        });
};

let deleteReason = (req, res, next) => {
    let filter = {
        _id: req.body._id,
    };
    let update = {
        isArchive: true,
    };
    return reasonsModel
        .findOneAndUpdate(
            filter, {
                $set: update,
            }, {
                new: true,
            }
        )
        .then((updatedReason) => {
            if (updatedReason) {
                resultObject.message = "Reason deleted successfully.";
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70022,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70022,
            });
        });
};

let getPackageCharges = (req, res, next) => {
    packageModel
        .find()
        .then((packages) => {
            responseModule.successResponse(res, {
                success: 1,
                message: "Packages fetched successfully.",
                data: {
                    packageSizeCharges: packages,
                },
            });
        })
        .catch((err) => {
            return next({
                msgCode: 70029,
            });
        });
};

let updatePackageCharges = (req, res, next) => {
    let filter = {
        _id: req.body.package._id,
    };
    let update = {
        charges: req.body.package.charges,
    };
    return packageModel
        .findOneAndUpdate(
            filter, {
                $set: update,
            }, {
                new: true,
            }
        )
        .then((updatedPackage) => {
            if (updatedPackage) {
                resultObject.message = "Package updated successfully.";
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70032,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70032,
            });
        });
};

let getVersions = (req, res, next) => {
    const deviceType = parseInt(_.trim(req.body.deviceType)) || 0;
    return GeneralRate.find({}, {
            appDetails: 1,
        })
        .then((versions) => {
            if (versions) {
                let devices = [];

                versions[0].appDetails.forEach(function(item) {
                    if (deviceType == item.deviceType) {
                        devices.push(item);
                    } else if (deviceType == item.deviceType) {
                        devices.push(item);
                    }
                });

                resultObject.message = "Versions fetched successfully.";
                resultObject.data = {
                    versions: devices,
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70033,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70033,
            });
        });
};

let updateVersion = (req, res, next) => {
    const version = req.body.version;
    let filter = {
        "appDetails._id": version._id,
    };
    let fields = {
        "appDetails.$.forceUpdate": version.forceUpdate,
        "appDetails.$.appLink": version.appLink,
        "appDetails.$.appVersion": version.appVersion,
    };
    return GeneralRate.findOneAndUpdate(
            filter, {
                $set: fields,
            }, {
                new: true,
            }
        )
        .then((updatedVersions) => {
            if (updatedVersions) {
                resultObject.message = "Settings updated successfully.";
                resultObject.data = {
                    versions: updatedVersions,
                };
                responseModule.successResponse(res, resultObject);
            } else {
                return next({
                    msgCode: 70034,
                });
            }
        })
        .catch((err) => {
            return next({
                msgCode: 70034,
            });
        });
};

let getDeliveryCharges = (req, res, next) => {
    const offset = req.body.offset ? parseInt(req.body.offset) : 0,
        limit = req.body.limit ? parseInt(req.body.limit) : 20;

    return deliveryCharges.count({}).then((count) => {
        return deliveryCharges
            .find({})
            .skip(offset)
            .limit(limit)
            .sort({
                createdAt: -1,
            })
            .then((dCharges) => {
                if (dCharges) {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Delivery charges fetched successfully.",
                        data: {
                            deliveryCharges: dCharges,
                            totalRecords: count,
                        },
                    });
                } else {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Delivery charges fetched successfully.",
                        data: {
                            deliveryCharges: [],
                            totalRecords: count,
                        },
                    });
                }
            })
            .catch((err) => {
                winston.error(err);
                return next({
                    msgCode: 70038,
                });
            });
    });
};

let addEditDeliveryCharges = (req, res, next) => {
    const startRange = parseFloat(req.body.startRange),
        endRange = parseFloat(req.body.endRange),
        charges = parseFloat(req.body.charges),
        type = _.trim(req.body.type);

    if (req.body._id) {
        let filter = {
            _id: _.trim(req.body._id),
        };
        let update = {
            startRange: startRange,
            endRange: endRange,
            charges: charges,
            type: type,
        };
        return deliveryCharges
            .findOneAndUpdate(
                filter, {
                    $set: update,
                }, {
                    new: true,
                }
            )
            .then((updateDeliveryCharges) => {
                if (updateDeliveryCharges) {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Delivery charges updated successfully.",
                        data: {
                            isUpdated: true,
                        },
                    });
                } else {
                    return next({
                        msgCode: 70039,
                    });
                }
            })
            .catch((err) => {
                winston.error(err);
                return next({
                    msgCode: 70039,
                });
            });
    } else {
        let filter = {
            startRange: startRange,
            endRange: endRange,
            type: type,
        };

        let update = {
            startRange: startRange,
            endRange: endRange,
            charges: charges,
            type: type,
        };
        return deliveryCharges
            .findOneAndUpdate(
                filter, {
                    $set: update,
                }, {
                    new: true,
                    upsert: true,
                }
            )
            .then((deliveryChargesAdded) => {
                if (deliveryChargesAdded) {
                    return responseModule.successResponse(res, {
                        success: 1,
                        message: "Delivery charges added successfully.",
                        data: {
                            isUpdated: true,
                        },
                    });
                } else {
                    return next({
                        msgCode: 70040,
                    });
                }
            })
            .catch((err) => {
                winston.error(err);
                return next({
                    msgCode: 70040,
                });
            });
    }
};

let deleteDeliveryCharges = (req, res, next) => {
    if (!req.body.deliveryChargeId || req.body.deliveryChargeId === "") {
        return next({
            msgCode: 70041,
        });
    }

    const deliveryChargeId = _.trim(req.body.deliveryChargeId);

    deliveryCharges
        .findOne({
            _id: deliveryChargeId,
        })
        .then((isFound) => {
            if (isFound) {
                deliveryCharges
                    .remove({
                        _id: deliveryChargeId,
                    })
                    .exec();

                return responseModule.successResponse(res, {
                    success: 1,
                    message: "Delivery charge removed successfully.",
                    data: {
                        isDeleted: true,
                    },
                });
            } else {
                return responseModule.successResponse(res, {
                    success: 0,
                    message: "Invalid delivery charge Id provided.",
                    data: {
                        isDeleted: false,
                    },
                });
            }
        })
        .catch((err) => {
            winston.error(err);
            return next({
                msgCode: 70038,
            });
        });
};

/** ********************************************************************* Send Notifications TO Users ************************************/
let sendNotificationsMethod = async(req, res, next) => {
    try {
        let userType = parseInt(req.body.userType) || 0, // 1: User, 2: Vendor, 3: Active Vendors, 4: InActive Vendors, 5: All Riders, 3: Active Riders, 4: InActive Riders,
            message = _.trim(req.body.text) || "";
        if (userType === 1) {
            let fetchAllUsers = await userAccounts.find({ isUser: true }).lean();
            asyncLib.forEachSeries(
                fetchAllUsers,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "user",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 2) {
            let fetchAllSps = await userAccounts.find({ isMerchant: true }).lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "merchant",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );

                    new orderNotificationsModel({
                        isAdminSendedNotification: true,
                        merchantId: data._id,
                        text: message,
                    }).save();
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 3) {
            let fetchAllSps = await userAccounts
                .find({ isMerchant: true, "merchantData.isAdminVerified": true })
                .lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "merchant",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    new orderNotificationsModel({
                        isAdminSendedNotification: true,
                        merchantId: data._id,
                        text: message,
                    }).save();
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 4) {
            let fetchAllSps = await userAccounts
                .find({ isMerchant: true, "merchantData.isAdminVerified": false })
                .lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "merchant",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    new orderNotificationsModel({
                        isAdminSendedNotification: true,
                        merchantId: data._id,
                        text: message,
                    }).save();
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 5) {
            let fetchAllSps = await userAccounts.find({ isSP: true }).lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "sp",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 6) {
            let fetchAllSps = await userAccounts
                .find({ isSP: true, "spData.isAdminVerified": true })
                .lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "sp",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        } else if (userType === 7) {
            let fetchAllSps = await userAccounts
                .find({ isSP: true, "spData.isAdminVerified": false })
                .lean();
            asyncLib.forEachSeries(
                fetchAllSps,
                (data, cb) => {
                    let socketNotificationData = {
                        title: "Infinity",
                        isAdminSended: true,
                        message,
                    };
                    commonLib.sendSocketDataAndNotification(
                        jsonKeys.adminNotificationEvent,
                        null,
                        data._id,
                        "sp",
                        socketNotificationData.message,
                        socketNotificationData,
                        socketNotificationData
                    );
                    cb();
                },
                (err) => {
                    if (err) {
                        return next({ msgCode: 70048 });
                    }
                }
            );

            return responseModule.successResponse(res, {
                success: 1,
                message: "Notifications send successfully successfully.",
                data: {},
            });
        }
    } catch (err) {
        winston.error(err);
        return next({ msgCode: 70048 });
    }
};

module.exports = {
    updateRate,
    updateIdentity,
    addIdentity,
    getRates,
    getIdentityDocs,
    getReasons,
    addReason,
    editReason,
    deleteReason,
    getPackageCharges,
    updatePackageCharges,
    getVersions,
    updateVersion,
    // Delivery Charges
    getDeliveryCharges,
    addEditDeliveryCharges,
    deleteDeliveryCharges,
    sendNotificationsMethod,
};