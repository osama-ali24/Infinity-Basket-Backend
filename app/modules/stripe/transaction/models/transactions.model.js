/*
    Programmer: Muhammad Waqar
    Date: February 06, 2018.
*/

var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var stripeTransactionSchema = new Schema({
    jobId: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: 'jobs'
    },
    stripeTransactionId: {type: String, required: true},
    spProfileId: {
        type: Schema.Types.ObjectId,
        ref: 'spProfiles',
        default: null,
        required: false
    },
    userId: {
        type: Schema.Types.ObjectId,
        required: true,
        ref: 'userAccount'
    },
    type: { type: String, required: true },
    details: {}
});

stripeTransactionSchema.plugin(timestamps);

module.exports = mongoose.model('stripeTransactions', stripeTransactionSchema);