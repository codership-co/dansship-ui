# Links that open the iPhone app

`public/.well-known/apple-app-site-association` tells iOS which addresses open the Dansship app when it is installed (universal links). Without the app, the same link opens the web, so the emails don't change.

- List only pages the app has. Events, tickets, installments (`/profile/bookings`), instructor, cuenta de cobro and admin stay on the web.
- Adding a page here needs the same route in `dansship-ui-mobile` (`lib/app/router.dart`).
- The file is served by every environment, but it only works for the domains in the app's own entitlements: today `dev.dansship.com`, in the simulator.
- `appIDs` is `<Apple team>.<bundle id>`. Update it if the app moves to another Apple team.
- `vercel.json` serves it as `application/json`; iOS doesn't follow redirects for it.
