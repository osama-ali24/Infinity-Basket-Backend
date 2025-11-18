/**
 * Created by Raza on 27/11/2019.
 */
let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

let Schema = mongoose.Schema;

let promoCodes = new Schema({
    code: {
        type: String,
        required: true,
        default: ''
    },
    name: {
        type: String,
        required: true,
        default: ''
    },
    startDate: {
        type: Number,
        required: true
    },
    expiryDate: {
        type: Number,
        required: true
    },
    percentage: {
        type: Number,
        default: 0,
    },
    maxDiscount: {
        type: Number,
        default: 0,
    },
    promoType: {
        type: Number, // 0: Fixed, 1: Percentage
        required: true,
        default: 0,
    },
    applicantType: {
        type: Number, // 0: Overall, 1: New Users, 2: Users who have spent specific amount on last order, 3: Users who have spent specific amount overall, 4: Delivery Charges
        required: true,
        default: 0,
    },
    lastOrderAmount: {
        type: Number,
        required: true,
        default: 0,
    },
    numberOfApplications: {
        type: Number,
        required: true,
        default: 5
    },
    promoText: {
        type: String,
        default: '',
    },
    status: {
        type: Number, // 0 => In-Active, 1 => Active, 2 => Expired, 3 => Deleted
        required: true,
        default: 1,
    },
    isSend: {
        type: Boolean, // Bit - to tell that admin pressed send message button
        default: false
    },
    offset: {
        type: Number, // Bit - amount of users message has been sent by cron
        required: true,
        default: 0,
    },
    allSent: {
        type: Boolean, // Bit - to tell all messages sent to all users
        default: false,
    },
    image: {
        type: String,
        default: '',
    },
    mobileImage: {
        type: String,
        default: ''
    },
    forDeviceTypeUsers: {
        type: Number, // 1: Only for App, 2: Only for Web, 3: For Both Apps & Web,
        required: true,
        default: 3
    },
    isHidden: {
        type: Boolean,
        default: false
    },
});

promoCodes.plugin(timestamps);

module.exports = mongoose.model('promoCodes', promoCodes);