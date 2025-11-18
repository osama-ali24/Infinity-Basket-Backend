/*
    Programmer: Muhammad Waqar
    Date: February 12, 2018.
    This model will be used for both user and service provider temporary accounts
*/

'use strict';

const mongoose = require('mongoose'),
    mongoose_timestamps = require('mongoose-timestamp'),
    schema = mongoose.Schema;

let addressObj = {
    streetAddress: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    country: { type: String, default: null },
    postalCode: { type: String, default: null }
};

let tempAccounts = new schema({
    firstName: { type: String },
    lastName: { type: String },
    email: { type: String, required: true },
    password: { type: String, required: true },
    address: addressObj,
    confirmationCode: { type: String },
    confirmationCodeExpirationTime: { type: Number },
    userType: { type: String, required: true },
    dob: { type: Number, default: 0 },
    phoneNumber: { type: String },
    phoneNumberCode: { type: String, default: '' },
    profileImage: { type: String, default: '' }
});

tempAccounts.plugin(mongoose_timestamps);

mongoose.model('tempAccounts', tempAccounts);