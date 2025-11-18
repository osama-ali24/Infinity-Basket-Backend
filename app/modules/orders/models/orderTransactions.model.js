let mongoose = require('mongoose'),
    Schema = mongoose.Schema;

let orderTransactionSchema = new Schema({
    orderId: { type: Schema.Types.ObjectId, ref: 'orders', default: null },
    amount: { type: Number, default: 0 },
    status: { type: String, default: '' },
    cardNum: { type: String, default: '' },
    cardType: { type: String, default: '' }
}, { versionKey: false });

module.exports = mongoose.model('orderTransactions', orderTransactionSchema);