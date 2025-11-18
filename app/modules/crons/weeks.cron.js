const winston = require('winston'),
    moment = require('moment'),
    _ = require('lodash'),
    mongoose = require('mongoose'),
    promoCodes = mongoose.model('promoCodes'),
    Weeks = mongoose.model('Weeks');

let checkWeeksIsExist = () => {
    winston.info('***************** Cron Job for WeekGenerations ***********************');
    let weekNumber = moment().isoWeek();
    let weekYear = moment().year();
    let monthNumber = moment().month();

    let filter = { weekNumber: weekNumber, weekYear: weekYear, monthNumber: monthNumber };
    Weeks.findOne(filter).then((week) => {
        if (week) {
            winston.info('***************** week already Exists: ' + week.title + ' ***********************');
            return;
        } else {
            winston.info('***************** Creating week ***********************');
            let weekStart = moment().startOf('isoweek').isoWeekday(1);
            let weekEnd = moment().startOf('isoweek').isoWeekday(7);
            let weekPeriod = '';

            if (weekStart.month() === weekEnd.month()) {
                weekPeriod = weekStart.date() + '-' + weekEnd.date() + ' ' + weekEnd.format('MMMM');
            } else {
                weekPeriod = weekStart.date() + ' ' + weekStart.format('MMMM') + '-' + weekEnd.date() + ' ' + weekEnd.format('MMMM');
            }

            let newWeek = {
                title: weekPeriod,
                weekNumber: weekNumber,
                weekYear: weekYear,
                weekStartDate: weekStart,
                weekEndDate: weekEnd,
                monthTitle: moment().format('MMMM, YYYY'),
                monthNumber: monthNumber
            };
            const weekNew = new Weeks(newWeek);
            weekNew.save((err) => {
                if (err) {
                    winston.error(err);
                }
                winston.info('***************** Week Created : ' + weekNew.title + '  ***********************');
                return;
            });
        }
    }).catch((err) => {
        winston.error(err);
    });
};

let expirePromoCode = async () => {
    try {
        winston.info('********************PromoCode CRON JOB START***********************************');
        let todaysDate = moment().unix();
        let checkExpiredPromoCodes = await promoCodes.find({ expiryDate: { $lt: todaysDate }, status: 1 });

        checkExpiredPromoCodes = JSON.parse(JSON.stringify(checkExpiredPromoCodes));
        let pmIds = _.uniq(checkExpiredPromoCodes.map(promoCodeId => {
            return promoCodeId._id;
        }));

        if (pmIds) {
            await promoCodes.update({
                _id: { $in: pmIds }
            }, { status: 2 });
        }
        winston.info('********************PromoCode CRON JOB END***********************************');
    } catch (err) {
        winston.error(err);
        return;
    }
};

module.exports = {
    checkWeeksIsExist,
    expirePromoCode,
};