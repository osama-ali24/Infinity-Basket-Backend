/**
 * Created by Mushahid on 07/16/2018.
 */
const bankController = require('./bank.controller');
const bankValidation = require('./bank.middleware');
const passport = require('../../../../config/passport');
const commonLib = require('../../globals/global.library');


module.exports = (app, version) => {
    app.post(version + '/admin/bank',passport.isAuthenticatedAdmin, bankController.getBanks);
    app.post(version + '/admin/bank/add', passport.isAuthenticatedAdmin, bankValidation.validateAddBank, bankController.addBank);
    app.post(version + '/admin/bank/edit', passport.isAuthenticatedAdmin,bankValidation.validateEditBank, bankController.editBank);
    app.post(version + '/admin/bank/delete', passport.isAuthenticatedAdmin, bankValidation.validateDeleteBank, bankController.deleteBank);
};