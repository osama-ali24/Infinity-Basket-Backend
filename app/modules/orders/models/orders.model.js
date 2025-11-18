/**
 * Created by Majid on 5/21/2018.
 */

'use strict';

let mongoose = require('mongoose'),
    timestamps = require('mongoose-timestamp'),
    Schema = mongoose.Schema,
    fieldsAliasPlugin = require('mongoose-aliasfield'),
    autoIncrement = require('mongoose-auto-increment');

let orderDateTimes = {
    orderDate: { type: Number },
    startTime: { type: Number, default: 0 },
    endTime: { type: Number, default: 0 },
    deliveredIn: { type: Number, default: 0 },
    arrivalTime: { type: Number, default: 0 }
};

let orderSideOptions = [{
    _id: false,
    title: { type: String, required: true },
    options: {
        type: [{
            _id: false,
            option: { type: String, required: true },
            price: { type: Number, default: 0 }
        }]
    }
}];

let products = [{
    _id: false,
    productId: { type: Schema.Types.ObjectId, ref: 'products' },
    quantity: { type: Number },
    price: { type: Number },
    discountedPrice: { type: Number },
    promotionalPrice: { type: Number, default: 0 },
    instructions: { type: String },
    name: { type: String },
    unit: { type: String },
    image: { type: String },
    merchantId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    distance: { type: Number, default: 0 }, // In Km
    sideOptions: {
        type: orderSideOptions,
        default: []
    },
    availability: { type: Number, default: 0 }, // 0 => Not Selected, 1 => available, 2 => not-available, 3 => limitedStock
    limitedStock: { type: Number, default: 0 },
    isAgeRestricted: { type: Boolean, default: false },
    isOrderNotificationSent: { type: Boolean, default: false },
    status: { type: Number, enum: config.orderStatusesNumbers, default: 1 },
    statusText: { type: String, enum: config.orderStatuses, required: true, default: '' },
    isAdminNotify: { type: Boolean, default: false },
    isOfferSend: { Types: Boolean, default: false },
    adminNotificationTime: { type: Number, default: 0 },
    rejectedReason: { type: String, default: '' },
    isOrderRejected: { type: Boolean, default: false },
    isPreparationTimeRequire: { type: Boolean, default: false }
}];

let items = [{
    name: { type: String },
    image: { type: String }
}];

let amounts = {
    orderAmount: { type: Number, default: 0 },
    deliveryAmount: { type: Number, default: 0 },
    deliveryChargesPerKm: { type: Number, default: 0 },
    totalAmount: { type: Number, default: 0 },
    appChargesAmount: { type: Number, default: 0 },
    appChargesPercentage: { type: Number, default: 0 },
    deliveryAppChargesAmount: { type: Number, default: 0 },
    surCharges: { type: Number, default: 0 },
    vatCharges: { type: Number, default: 0 },
    driverTipAmount: { type: Number, default: 0 },
    isDeliveryFree: { type: Boolean, default: false },
    merchantPricing: [{
        merchantId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
        connectedAccountId: { type: String, default: '' },
        deliveryDistance: { type: Number, default: 0 },
        deliveryCharges: { type: Number, default: 0 },
        appChargesAmount: { type: Number, default: 0 },
        driverAmount: { type: Number, default: 0 },
        totalProductsAmount: { type: Number, default: 0 },
        deliveryAppChargesAmount: { type: Number, default: 0 },
        discountAppliedOnAmount: { type: Number, default: 0 },
        promoDiscount: { type: Number, default: 0 },
        orderAmount: { type: Number, default: 0 },
        promoType: { type: Number, default: 0 },
        promoCodeId: { type: String, default: '' },
        status: { type: Number, enum: config.orderStatusesNumbers, default: 0 }, // 0= Reject/Cancel/Pending, 1= Accecpted
    }],
    promoCodeDiscount: { type: Number, default: 0 },
    promoCodeId: { type: String, ref: 'promoCodes', default: null },
    promoType: { type: Number, default: 0 }, // 0 Not Applied, 1 for SubTotal, 2 On Delivery Charges,
    userCustomerId: { type: String, default: '' },
    chargedAmountFromUser: { type: Number, default: 0 },
    isUserCharged: { type: Boolean, default: false },
    userChargedId: { type: String, default: '' },
    userTransactionId: { type: String, default: '' },
    isAmountCaptured: { type: Boolean, default: false },
    isAmountTransferredToSP: { type: Boolean, default: false },
    isAmountTransferredToVendor: { type: Boolean, default: false },
};

let orderCancellation = {
    atJobStatus: { type: Number, default: 0 },
    dateTime: { type: Number, default: 0 },
    by: { type: String, default: '' },
    charges: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    reasonId: { type: Schema.Types.ObjectId, ref: 'reasons', default: null }
};

let addressObj = {
    address: { type: String },
    location: {
        'type': { type: String, enum: 'Point', default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] }
    },
    city: { type: String, default: '' },
    postalCode: { type: String, default: '' }
};

let orderTransaction = {
    status: { type: Boolean, default: false }, // false: Pending, true: Paid
    transactionDate: { type: Number, default: 0 }
};

let orderSchema = new Schema({
    userId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    spId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    merchantId: { type: Schema.Types.ObjectId, ref: 'accounts', default: null },
    spConnectedAccountId: { type: String, default: '' },
    status: { type: Number, enum: config.orderStatusesNumbers, default: 0 },
    statusText: { type: String, enum: config.orderStatuses, required: true },
    pickUpAddress: { type: addressObj, default: null },
    deliveryAddress: { type: addressObj },
    orderNote: { type: String, default: '' },
    orderDateTimes: orderDateTimes,
    orderTransaction: orderTransaction,
    receiptURL: { type: String, default: '' },
    amounts: amounts,
    isChangeRequired: { type: Boolean, default: false },
    changeType: { type: Number, default: 0 },
    isVendorOrdered: { type: Boolean, default: false },
    orderCancellation: orderCancellation,
    type: { type: Number, default: 1 }, // 1 => Normal Order, 2 => Custom PickUp
    deliveryType: { type: Number, default: 1 }, // 1 => Pick Up. 2 => Delivery
    products: { type: products, default: [] },
    isPreOrder: { type: Boolean, default: false },
    items: { type: items, default: [] },
    isPickUpFragile: { type: Boolean },
    distance: { type: Number, default: 0 }, // In Km
    packageSizeId: { type: Schema.Types.ObjectId, ref: 'packageSizes', default: null },
    isPreparationTimeRequire: { type: Boolean, default: false },
    orderId: { type: Number },
    isDeliveryFree: { type: Boolean, default: false },
    isRatedByUser: { type: Boolean, default: false },
    lastNotificationSendTime: { type: Number, default: 0 },
    isRatingReminderSent: { type: Boolean, default: false },
    cityId: { type: Schema.Types.ObjectId, ref: 'cities', default: null },
    isAllMerchantAcceptedOrder: { type: Boolean, default: false },
    routePoints: {
        'type': { type: String, default: 'LineString' },
        coordinates: { type: [], default: [] }
    },
    isOrderDoneByMerchant: { type: Boolean, default: false },
    isOrderAccepted: { type: Boolean, default: false },
    paymentMethod: { type: Number, default: 0 } // 1: Cash, 2: Card
});

orderSchema.plugin(timestamps);
orderSchema.plugin(fieldsAliasPlugin);
orderSchema.plugin(autoIncrement.plugin, { model: 'orders', field: 'orderId', startAt: 1000, incrementBy: 1 });
orderSchema.index({ 'pickUpAddress.location': '2dsphere' }, { name: 'IDX_PICKUP_LOCATION' });
orderSchema.index({ 'deliveryAddress.location': '2dsphere' }, { name: 'IDX_DELIVERY_LOCATION' });
orderSchema.index({ routePoints: '2dsphere' }, { name: 'IDX_ROUTE_POINTS_LOCATION' });
orderSchema.index({ status: 1 }, { background: true, name: 'IDX_STATUS' });
orderSchema.index({ type: 1 }, { background: true, name: 'IDX_TYPE' });

module.exports = mongoose.model('orders', orderSchema);