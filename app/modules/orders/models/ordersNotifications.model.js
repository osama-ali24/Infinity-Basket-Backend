/**
 * Created by Majid on 5/24/2018.
 */

var mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp');

var Schema = mongoose.Schema;

var orderNotificationsSchema = new Schema({
    orderId: {
        type: Schema.Types.ObjectId,
        // required: true,
        ref: 'orders'
    },
    spId: {
        type: Schema.Types.ObjectId,
        ref: 'accounts',
        default: null
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'accounts',
        default: null
    },
    merchantId: {
        type: Schema.Types.ObjectId,
        ref: 'accounts',
        default: null
    },
    isAdminSendedNotification: { type: Boolean, default: false },
    text: { type: String, default: '' },
    deviceType: { type: String, default: '' },
    deviceToken: { type: String, default: '' },
    isAccepted: { type: Boolean, default: false },
    isRejected: { type: Boolean, default: false },
    isCancelled: { type: Boolean, default: false },
    isTimeOut: { type: Boolean, default: false },
    isRead: { type: Boolean, default: false },
    orderStatus: { type: Number, default: null },
    orderStatusText: { type: String, default: null }
});

orderNotificationsSchema.plugin(timestamps);

orderNotificationsSchema.index({ userId: 1 }, { background: true, name: 'IDX_USER' });
orderNotificationsSchema.index({ spId: 1 }, { background: true, name: 'IDX_SP' });
orderNotificationsSchema.index({ orderId: 1 }, { background: true, name: 'IDX_ORDER' });

module.exports = mongoose.model('orderNotifications', orderNotificationsSchema);