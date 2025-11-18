const mongoose = require('mongoose'),
    winston = require('winston'),
    deliveryCharges = mongoose.model('deliveryCharges'),
    countryCodes = mongoose.model('countryCodes'),
    moment = require('moment');

let createDeliveryCharges = async() => {
    let isDeliveryChargesEsist = await deliveryCharges.findOne({}).lean();
    if (!isDeliveryChargesEsist) {
        let deliveryChargesRanges = [{
            type: 'Normal Order',
            startRange: 0,
            endRange: 29,
            charges: 5
        }, {
            type: 'Normal Order',
            startRange: 30,
            endRange: 99,
            charges: 8
        }, {
            type: 'Normal Order',
            startRange: 100,
            endRange: 199,
            charges: 10
        }, {
            type: 'Normal Order',
            startRange: 200,
            endRange: 499,
            charges: 14
        }, {
            type: 'Normal Order',
            startRange: 500,
            endRange: 699,
            charges: 18
        }, {
            type: 'Normal Order',
            startRange: 700,
            endRange: 899,
            charges: 20
        }, {
            type: 'Normal Order',
            startRange: 900,
            endRange: 10000000,
            charges: 40
        }];
        deliveryCharges.insertMany(deliveryChargesRanges);
        return;
    }
    winston.info('****Delivery Charges Seeder Runing****');
    return;
};

let createCountryCodes = async() => {
    let isCountryCodes = await countryCodes.findOne({}).lean();
    if (!isCountryCodes) {
        let countryCodesData = [{
            code: '+92',
            name: 'Pakistan'
        }, {
            code: '+1',
            name: 'United States'

        }, {
            code: '+49',
            name: 'Germany'

        }, {
            code: '+43',
            name: 'Austria'

        }, {
            code: '+41',
            name: 'Switzerland'
        }];

        countryCodes.insertMany(countryCodesData);
        return;
    }
    winston.info('**** Country Codes Seeder Runing****');
    return;
};

let createAll = async() => {
    createDeliveryCharges();
    createCountryCodes();
};

module.exports = {
    createAll
};