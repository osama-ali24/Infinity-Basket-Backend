const winston = require('./winston'),
    schedule = require('node-schedule'),
    weeklyCron = require('../app/modules/crons/weeks.cron'),
    productsImportCron = require('../app/modules/crons/products.cron'),
    ordersHelper = require('../app/modules/orders/controllers/helpers/orders.helper');

winston.info('************');
winston.info('************');
winston.info('NODE ENV: ', process.env.NODE_ENV);
winston.info('NODE APP INSTANCE: ', process.env.NODE_APP_INSTANCE);
winston.info('************');
winston.info('************');
// if (process.env.NODE_APP_INSTANCE == 0 || global.config.env === 'development') {
    // schedule.scheduleJob('0 0 * * *', weeklyCron.checkWeeksIsExist); // run on every day
    schedule.scheduleJob('*/35 * * * * *', ordersHelper.ordersCron); // run on every 35 seconds
    schedule.scheduleJob('0 0 * * *', ordersHelper.checkPromotionExpiration); // run on every day 12 am
    schedule.scheduleJob('*/5 * * * * *', ordersHelper.checkMerchantTimedOutOrders); // run on every 5 minutes
    schedule.scheduleJob('*/30 * * * *', weeklyCron.expirePromoCode); // run on every day 12 am
    // schedule.scheduleJob('*/50 * * * * *', orderCron.sendNotificationToUsers); // run on every 50 seconds
    // schedule.scheduleJob('*/5 * * * *', dealsCron.expireDeals); // run on every 5 minutes

    schedule.scheduleJob('*/30 * * * * *', ordersHelper.checkPendingOrders); // run on every 30 seconds
    schedule.scheduleJob('*/30 * * * *', ordersHelper.checkstripeStatusCron); // run on every 30 minutes
    schedule.scheduleJob('*/5 * * * *', ordersHelper.checkingAliases); // run on every 5 minutes
    // Import Products Cron 
    schedule.scheduleJob('*/15 * * * *', productsImportCron.importProductsCSVFiles); // run on every 15 minutes
// }