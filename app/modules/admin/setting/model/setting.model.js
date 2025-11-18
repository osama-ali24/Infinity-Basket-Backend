/**
 * Created by Majid on 5/17/2018.
 */

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let schema = mongoose.Schema,
    identityDocumentObj = {
        name: { type: String }
    },
    settingsSchema = new schema({
        identityDocumentTypes: [identityDocumentObj],
        nearByRadiusInKm: { type: Number },
        deliverBaseCharges: { type: Number, default: 5 },
        deliveryChargesPerKm: { type: Number },
        orderRadiusInKm: { type: Number },
        helplineNumber: { type: Number },
        orderTimeoutInSeconds: { type: Number },
        lastCronRunTime: { type: Number, default: 0 },
        merchantOrderTimeoutInMins: { type: Number, default: 0 },
        appDetails: [{
            deviceType: { type: Number, default: 1 }, // android: 1, ios: 2
            appType: { type: Number, default: 1 }, // user: 1, sp: 2, merchant: 3
            appVersion: { type: String, default: '' },
            forceUpdate: { type: Boolean, default: false },
            appLink: { type: String, default: '' },
        }],
        deliveryChargesRanges: [{
            startRange: { type: Number, required: true },
            endRange: { type: Number, required: true },
            charges: { type: Number, required: true }
        }],
        surChargesPercentage: { type: Number, default: 0 },
        vatChargesPercentage: { type: Number, default: 0 },
        adminNotificationTime: { type: Number, default: 0 }, // Time in Mins
        pendingJobRejectionTime: { type: Number, default: 0 }, // Time in Mins
        ageRestrictionText: { type: String, default: '' },
        ageForProductRestriction: { type: Number, default: 0 },
        driverPercentage: { type: Number, default: 65 },
        freeDeliveryBaseAmount: { type: Number, default: 100 },
        ruppesToDollarConversionRate: { type: Number, default: 185.50 }
    });

settingsSchema.plugin(timestamps);

const settingObject = mongoose.model('settings', settingsSchema);

let verificationObj = [
    { name: 'Govt. Issued ID Card' },
    { name: 'Govt. Issued Passport' }
],
    appDetails = [{
        deviceType: 1,
        appType: 1,
        appVersion: 1,
        forceUpdate: false,
        appLink: 'www.google.com'
    }, {
        deviceType: 1,
        appType: 2,
        appVersion: 1,
        forceUpdate: false,
        appLink: 'www.google.com'
    }, {
        deviceType: 1,
        appType: 3,
        appVersion: 1,
        forceUpdate: false,
        appLink: 'www.google.com'
    }, {
        deviceType: 2,
        appType: 1,
        appVersion: '1.0',
        forceUpdate: false,
        appLink: 'www.google.com'
    }, {
        deviceType: 2,
        appType: 2,
        appVersion: '1.0',
        forceUpdate: false,
        appLink: 'www.google.com'
    }],
    deliveryChargesRanges = [{
        startRange: 0,
        endRange: 29,
        charges: 5
    }, {
        startRange: 30,
        endRange: 99,
        charges: 8
    }, {
        startRange: 100,
        endRange: 199,
        charges: 10
    }, {
        startRange: 200,
        endRange: 499,
        charges: 14
    }, {
        startRange: 500,
        endRange: 699,
        charges: 18
    }, {
        startRange: 700,
        endRange: 899,
        charges: 20
    }, {
        startRange: 900,
        endRange: 10000000,
        charges: 40
    }];

// seed documents
let setting = [{
    identityDocumentTypes: verificationObj,
    nearByRadiusInKm: 10,
    deliveryChargesPerKm: 2,
    orderRadiusInKm: 20,
    orderTimeoutInSeconds: 30,
    helplineNumber: '111111111',
    merchantOrderTimeoutInMins: 15,
    appDetails: appDetails,
    deliveryChargesRanges: deliveryChargesRanges,
    surChargesPercentage: 8,
    vatChargesPercentage: 12,
    ageRestrictionText: 'Age restricted product found in your order. Kindly provide your valid date of birth to verify your age.',
    ageForProductRestriction: 18,
    adminNotificationTime: 2,
    pendingJobRejectionTime: 3,
    freeDeliveryBaseAmount: 100

}];

settingObject.find({}, (err, professionObjects) => {
    if (!professionObjects.length) {
        settingObject.insertMany(setting, err => {
            if (err) {
                winston.error(err);
            }
        });
    }
});

module.exports = settingObject;