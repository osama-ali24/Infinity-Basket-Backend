/**
 * Created by Majid on 5/9/2018.
 */

'use strict';

const mongoose = require('mongoose'),
    mongoose_timestamps = require('mongoose-timestamp'),
    bcrypt = require('bcryptjs'),
    SALT_WORK_FACTOR = 10,
    schema = mongoose.Schema,
    winston = require('winston'),
    global = require('../../globals/global.library');

let addressObject = {
        description: { type: String, default: '' },
        postalCode: { type: String, default: '' },
        city: { type: String, default: '' },
        country: { type: String, default: '' },
        fullName: { type: String, default: '' },
        phoneNumber: { type: String, default: '' },
        location: {
            type: { type: String },
            coordinates: [Number]
        },
        isSelected: { type: Boolean, default: false }
    },
    addressObj = {
        streetAddress: { type: String, default: null },
        city: { type: String, default: null },
        state: { type: String, default: null },
        country: { type: String, default: null },
        postalCode: { type: String, default: null }
    },
    basicUserData = {
        firstName: { type: String },
        lastName: { type: String },
        phoneNumber: { type: String, default: '' },
        phoneNumberCode: { type: String, default: '' },
        salt: { type: String },
        password: { type: String },
        addresses: [addressObject],
        userCardData: {
            postalCode: { type: String, default: '' },
            address: { type: String, default: '' }
        },
        profileImage: { type: String, default: '' },
        deviceToken: { type: String },
        deviceType: { type: String, enum: config.deviceTypes },
        resetPassCode: { type: Number },
        resetPassCodeExpirationTime: { type: Number },
        resetPhoneNumber: { type: String },
        resetPhoneNumberCode: { type: String },
        phoneVerificationCode: { type: String },
        phoneVerificationCodeExpirationTime: { type: Number },
        sessionId: { type: String, default: null },
        snsToken: { type: String, default: null },
        isBlocked: { type: Boolean, default: false, required: true },
        isPhoneVerified: { type: Boolean, default: false }
    },
    additionalUserData = {
        isFacebookAccount: { type: Boolean, default: false },
        facebookId: { type: String },
        facebookToken: { type: String },
        facebookEmailUpdate: { type: Boolean, default: false },
        facebookPasswordUpdate: { type: Boolean, default: false },
        dob: { type: Number, default: 0 },
        isNewAgeDocumentProvided: { type: Boolean, default: false },
        documents: {
            ageVerificationFront: { type: String, default: '' },
            ageVerificationBack: { type: String, default: '' }
        },
        isPaymentAccountExists: { type: Boolean, default: false },
        isStripeCustomer: { type: Boolean, default: false },
        isAppleAccount: { type: Boolean, default: false },
        isApplePhoneUpdate: { type: Boolean, default: false },
        appleId: { type: String, default: '' }
    },
    additionalSPData = {
        address: addressObj,
        isOnline: { type: Boolean, default: false },
        isAdminVerified: { type: Boolean, default: false },
        isAdminRejected: { type: Boolean, default: false },
        vehiclePlateNumber: { type: String, default: '' },
        dob: { type: Number, default: 0 },
        vehicleType: { type: schema.ObjectId, ref: 'vehicleTypes', default: null },
        documents: {
            identityDocumentTypeId: { type: schema.ObjectId, ref: 'settings.identityDocumentTypes', default: null },
            identityDocumentFront: { type: String, default: '' },
            identityDocumentBack: { type: String, default: '' },
            drivingLicenseFront: { type: String, default: '' },
            drivingLicenseBack: { type: String, default: '' }
        },
        bankInfo: {
            accountNumber: { type: String, default: '' },
            accountTitle: { type: String, default: '' },
            routingNumber: { type: String, default: '' }
        },
        bankId: {
            type: schema.ObjectId,
            ref: 'banks'
        },
        currentLocation: {
            'type': { type: String, default: 'Point' },
            coordinates: { type: [Number], default: [0, 0] }
        },
        lastNotificationSendTime: { type: Number, default: 0 },
        currentOrders: { type: Number, default: 0 },
        type: { type: Number, default: 1 }, // 1: Regular Rider, 0: Backup Driver
        cityId: { type: schema.ObjectId, ref: 'cities', default: null },
        avgRating: { type: Number, default: 5 },
        reviewsCount: { type: Number, default: 0 },
        isPaymentAccountExists: { type: Boolean, default: false }
    },

    userData = Object.assign({}, basicUserData, additionalUserData),
    spData = Object.assign({}, basicUserData, additionalSPData),

    adminData = {
        firstName: { type: String },
        lastName: { type: String },
        password: { type: String },
        salt: { type: String },
        sessionId: { type: String, default: null }
    },
    timings = {
        openingHour: { type: Number, default: 24 },
        openingMin: { type: Number, default: 0 },

        closingHour: { type: Number, default: 24 },
        closingMin: { type: Number, default: 0 },
    },
    daysTiming = [{
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'monday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'tuesday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'wednesday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'thursday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'friday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'saturday' }
        },
        {
            enabled: { type: Boolean, default: false, },
            timings,
            day: { type: String, default: 'sunday' }
        },
    ],
    merchantData = {
        name: { type: String },
        isDefault: { type: Boolean, default: false },
        phoneNumber: { type: String },
        password: { type: String },
        merchantTypeId: {
            type: schema.ObjectId,
            ref: 'merchantTypes'
        },
        cityId: {
            type: schema.ObjectId,
            ref: 'cities'
        },
        isAllowPreOrder: { type: Boolean, default: false },
        isMerchantClosed: { type: Boolean, default: false },
        productsLinked: { type: Number, default: 0 },
        isBlocked: { type: Boolean, default: false },
        isAdminVerified: { type: Boolean, default: false },
        isAdminRejected: { type: Boolean, default: false },
        rejectedReasons: [{ reason: { type: String } }],
        resetPasswordToken: String,
        resetPasswordTokenExpirationTime: Date,
        image: { type: String, default: '' },
        logoImage: { type: String, default: '' },
        bannerImages: { type: Array, default: [] },
        currentLocation: {
            'type': { type: String, default: 'Point' },
            coordinates: { type: [Number], default: [0, 0] }
        },
        address: { type: String, default: '' },
        joiningDate: { type: Number, default: 0 },
        avgRating: { type: Number, default: 5 },
        reviewsCount: { type: Number, default: 0 },
        appChargesPercentage: { type: Number, default: 10 },
        bankInfo: {
            routingNumber: { type: String, default: '' },
            accountNumber: { type: String, default: '' },
            crnNumber: { type: String, default: '' }
        },
        isConnectedAccountExists: { type: Boolean, default: false },
        isAccountCompleted: { type: Boolean, default: false },
        dob: { type: String, default: '' },
        firstName: { type: String, default: '' },
        lastName: { type: String, default: '' },
        documents: {
            // identityDocumentTypeId: { type: schema.ObjectId, ref: 'settings.identityDocumentTypes', default: null },
            identityDocumentFront: { type: String, default: '' },
            identityDocumentBack: { type: String, default: '' },
            // drivingLicenseFront: { type: String, default: '' },
            // drivingLicenseBack: { type: String, default: '' }
        },
        certificates: {
            firstImage: { type: String, default: '' },
            secoundImage: { type: String, default: '' }
        },
        bankAdditionalInfo: {
            docFront: { type: String, default: '' },
            docBack: { type: String, default: '' },
            bankAddress1: { type: String, default: '' },
            bankAddress2: { type: String, default: '' },
            bankCity: { type: String, default: '' },
            bankEmail: { type: String, default: '' },
            bankFirstName: { type: String, default: '' },
            bankJobTitle: { type: String, default: '' },
            bankLasttName: { type: String, default: '' },
            bankPostalCode: { type: String, default: '' }
        },
        timezone: { type: String, default: 'Europe/London' },
        sessions: {
            type: [{
                _id: false,
                sessionId: { type: String, default: null },
                deviceToken: { type: String },
                deviceType: { type: String, enum: config.deviceTypes },
                snsToken: { type: String, default: null },
                socketId: { type: String, default: '' }
            }],
            default: []
        },
        timings: {
            customDaysFlag: { type: Boolean, default: false },
            defaultTimings: timings,
            daysTiming,
        },
        tagLine: { type: String, default: '' },
        alias: { type: String, default: '' }
    };

/** ************************************************ User Accounts Model ****************************************************/
let accounts = new schema({
    email: { type: String, required: true },
    isUser: { type: Boolean, default: false },
    isSP: { type: Boolean, default: false },
    isAdmin: { type: Boolean, default: false },
    isMerchant: { type: Boolean, default: false },
    isArchived: { type: Number, default: 0 }, // 0: Active, 1: Deleted
    userData: userData,
    spData: spData,
    adminData: adminData,
    merchantData: merchantData
});

accounts.plugin(mongoose_timestamps);
// accounts.index({ 'userData.currentLocation': '2dsphere' }, { name: 'IDX_USER_CURRENT_LOCATION' });
accounts.index({ 'spData.currentLocation': '2dsphere' }, { name: 'IDX_SP_CURRENT_LOCATION' });
accounts.index({ email: 1 }, { background: true, name: 'IDX_USER_NAME' });
accounts.index({ isMerchant: 1 }, { background: true, name: 'IDX_IS_MERCHANT' });
accounts.index({ 'merchantData.merchantTypeId': 1 }, { background: true, name: 'IDX_MERCHANT_TYPE' });
accounts.index({ 'merchantData.cityId': 1 }, { background: true, name: 'IDX_CITY' });
accounts.index({ 'merchantData.currentLocation': '2dsphere' }, { name: 'IDX_MERCHANT_CURRENT_LOCATION' });

/** *************************************************************************************************************************/
accounts.pre('save', function(next) {
    let user = this;

    if (user.merchantData.name && user.isModified('merchantData.name')) {
        user.merchantData.alias = global.generateAlias(user.merchantData.name);
    }

    if (user.isModified('userData.password')) {
        bcrypt.genSalt(SALT_WORK_FACTOR, (err, salt) => {
            if (err) return next(err);

            // hash the password using our new salt
            bcrypt.hash(user.userData.password, salt, (err, hash) => {
                if (err) return next(err);

                // override the cleartext password with the hashed one
                user.userData.password = hash;
                user.userData.salt = salt;
                next();
            });
        });
    } else if (user.isModified('spData.password')) {
        bcrypt.genSalt(SALT_WORK_FACTOR, (err, salt) => {
            if (err) return next(err);

            // hash the password using our new salt
            bcrypt.hash(user.spData.password, salt, (err, hash) => {
                if (err) return next(err);

                // override the cleartext password with the hashed one
                user.spData.password = hash;
                user.spData.salt = salt;
                next();
            });
        });
    } else if (user.isModified('adminData.password')) {
        bcrypt.genSalt(SALT_WORK_FACTOR, (err, salt) => {
            if (err) return next(err);

            // hash the password using our new salt
            bcrypt.hash(user.adminData.password, salt, (err, hash) => {
                if (err) return next(err);

                // override the cleartext password with the hashed one
                user.adminData.password = hash;
                user.adminData.salt = salt;
                next();
            });
        });
    } else if (user.isModified('merchantData.password')) {
        bcrypt.genSalt(SALT_WORK_FACTOR, (err, salt) => {
            if (err) return next(err);

            // hash the password using our new salt
            bcrypt.hash(user.merchantData.password, salt, (err, hash) => {
                if (err) return next(err);

                // override the cleartext password with the hashed one
                user.merchantData.password = hash;
                user.merchantData.salt = salt;
                next();
            });
        });
    } else {
        next();
    }
});

accounts.methods.comparePassword = function(candidatePassword, userType, cb) {
    if (userType === 'user') {
        if (this.isUser) {
            if (this.userData.password) {
                bcrypt.compare(candidatePassword, this.userData.password, (err, isMatch) => {
                    if (err) {
                        return cb(err);
                    }
                    return cb(null, isMatch);
                });
            } else {
                return cb({ msgCode: 20028 });
            }
        } else {
            return cb({ msgCode: 20040 });
        }
    } else if (userType === 'sp') {
        if (this.isSP) {
            if (this.spData.password) {
                bcrypt.compare(candidatePassword, this.spData.password, (err, isMatch) => {
                    if (err) return cb(err);
                    return cb(null, isMatch);
                });
            } else {
                return cb({ msgCode: 20028 });
            }
        } else {
            return cb({ msgCode: 20041 });
        }
    } else if (userType === 'admin') {
        if (this.isAdmin) {
            if (this.adminData.password) {
                bcrypt.compare(candidatePassword, this.adminData.password, (err, isMatch) => {
                    if (err) {
                        return cb(err);
                    }
                    cb(null, isMatch);
                });
            } else {
                return cb({ msgCode: 20028 });
            }
        } else {
            return cb({ msgCode: 20042 });
        }
    } else if (userType === 'merchant') {
        if (this.isMerchant) {
            if (this.merchantData.password) {
                bcrypt.compare(candidatePassword, this.merchantData.password, (err, isMatch) => {
                    if (err) {
                        return cb(err);
                    }
                    return cb(null, isMatch);
                });
            } else {
                return cb({ msgCode: 20028 });
            }
        } else {
            return cb({ msgCode: 20043 });
        }
    } else {
        return cb({ msgCode: 20011 });
    }
};

const userObject = mongoose.model('accounts', accounts);

userObject.findOne({ isAdmin: true }).then(userFound => {
    if (!userFound) {
        let createUserObject = {
            email: 'admin@infinity.com',
            isAdmin: true,
            'adminData.firstName': 'Super',
            'adminData.lastName': 'Admin',
            'adminData.password': 'infinity'
        };

        new userObject(createUserObject).save().then(userCreated => {
            winston.info('Admin User is created successfully.');
        }).catch(err => {
            winston.info(err);
        });
    } else {
        winston.info('Admin User already exists.');
    }
});

module.exports = userObject;
