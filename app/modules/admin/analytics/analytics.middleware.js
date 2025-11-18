
const winston = require('winston');

let isAdminUser = (req, res, next) => {
    if (req.user.userType === 'ADMIN') {
        return next();
    } else {
        return next({ msgCode: 6100 });
    }
};


module.exports = {
    isAdminUser,
}