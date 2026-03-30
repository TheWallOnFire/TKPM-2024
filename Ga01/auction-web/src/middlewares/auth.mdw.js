export function isAuthenticated(req, res, next) {
    if (req.session.isAuthenticated && req.session.authUser) {
        next();
    } else {
        req.session.returnUrl = req.originalUrl;
        res.redirect('/account/signin');
    }
}

export function isSeller(req, res, next) {
    // Guard: kiểm tra đã đăng nhập chưa
    if (!req.session.isAuthenticated || !req.session.authUser) {
        req.session.returnUrl = req.originalUrl;
        return res.redirect('/account/signin');
    }
    // Kiểm tra role
    if (req.session.authUser.role === 'seller') {
        next();
    } else {
        res.status(403).render('403');
    }
}

export function isAdmin(req, res, next) {
    // Guard: kiểm tra đã đăng nhập chưa
    if (!req.session.isAuthenticated || !req.session.authUser) {
        req.session.returnUrl = req.originalUrl;
        return res.redirect('/account/signin');
    }
    // Kiểm tra role
    if (req.session.authUser.role === 'admin') {
        next();
    } else {
        res.status(403).render('403');
    }
}