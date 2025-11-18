/**
 * Created by Raza Tayyab on 12/26/2017.
 */

var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var paymentCards = {
    cardId: { type: String, required: true },
    brand: { type: String, required: true },
    expMonth: { type: Number, required: true },
    expYear: { type: Number, required: true },
    lastFour: { type: Number, required: true },
    isDefault: { type: Boolean, default: false },
    legacy : { type: Boolean, default:true }
};

var stripeCustomerSchema = new Schema({
    customerId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, required: true, ref: 'accounts' },
    cards: [paymentCards],
    default_source: { type: String }
});

stripeCustomerSchema.plugin(timestamps);
stripeCustomerSchema.index({ userId: 1 }, { background: true, name: 'IDX_USER' });
stripeCustomerSchema.index({ userId: 1, customerId: 1 }, { background: true, name: 'IDX_STRIPE_CUSTOMER_USER' });

module.exports = mongoose.model('stripeCustomers', stripeCustomerSchema);
