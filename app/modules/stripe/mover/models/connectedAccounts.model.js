/*
    Programmer: Muhammad Waqar
    Date: January 26, 2018.
*/

var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var verification = {
    disabled_reason: { type: String, default: null },
    due_by: { type: String, default: null },
    fields_needed: []
};

var stripeConnectedSchema = new Schema({
    connectedAccountId: { type: String, required: true },
    accountId: { type: Schema.Types.ObjectId, required: true, ref: 'accounts' },
    type: { type: String, required: true },
    payoutSchedule: {},
    verification: verification,
    externalAccounts: []
});

stripeConnectedSchema.plugin(timestamps);
stripeConnectedSchema.index({ spProfileId: 1, connectedAccountId: 1 }, { background: true, name: 'IDX_STRIPE_CONNECTED_USER' });

module.exports = mongoose.model('stripeConnectedAccounts', stripeConnectedSchema);