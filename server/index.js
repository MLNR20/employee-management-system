import http from 'http';
import mongoose from 'mongoose';
import config from './src/infrastructure/config/config.js';
import * as useCases from './src/container.js';
import { createApp } from './src/presentation/http/app.js';
import { createSocketServer } from './src/infrastructure/realtime/createSocketServer.js';
import { replaceLegacyUniqueIndexes } from './src/infrastructure/persistence/mongo/softDeleteIndexes.js';
import { startPayrollPeriodJob } from './src/infrastructure/jobs/payrollPeriodJob.js';
import { startMilestoneJob } from './src/infrastructure/jobs/milestoneJob.js';
import { startOverdueShiftJob } from './src/infrastructure/jobs/overdueShiftJob.js';

const DATABASE_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];
const app = createApp({
    ...useCases,
    corsOrigins: config.CORS_ORIGINS,
    requestTimeoutMs: config.REQUEST_TIMEOUT_MS,
    rateLimits: {
        api: { windowMs: config.RATE_LIMIT_WINDOW_MS, max: config.RATE_LIMIT_MAX },
        auth: { windowMs: config.AUTH_RATE_LIMIT_WINDOW_MS, max: config.AUTH_RATE_LIMIT_MAX },
        trustProxy: config.TRUST_PROXY
    },
    getHealth: () => ({ database: DATABASE_STATES[mongoose.connection.readyState] ?? 'unknown' })
});

// Socket.IO shares the HTTP port, so the app is served from an http.Server rather than app.listen.
const httpServer = http.createServer(app);
const io = createSocketServer(httpServer, {
    authUseCases: useCases.authUseCases,
    employeeAuthUseCases: useCases.employeeAuthUseCases,
    corsOrigins: config.CORS_ORIGINS,
});
useCases.notificationPublisher.attach(io);
useCases.ticketPublisher.attach(io);

httpServer.listen(config.PORT, () =>{
    console.log('SERVER RUNNING PERFECTLY');
})

// Log connection status
mongoose.connect(config.dbConnection).then(async ()=>{
    console.log('App connected to database');
    // Creates the 1st-15th and 16th-end payroll periods now, then checks again every day.
    startPayrollPeriodJob({
        payrollPeriodUseCases: useCases.payrollPeriodUseCases,
        utcOffsetMinutes: config.WORK_UTC_OFFSET_MINUTES,
    });
    // Checks for upcoming work anniversaries and birthdays now, then again every day.
    startMilestoneJob({
        milestoneUseCases: useCases.milestoneUseCases,
        utcOffsetMinutes: config.WORK_UTC_OFFSET_MINUTES,
    });
    // Closes shifts nobody timed out of, now and every 10 minutes.
    startOverdueShiftJob({ attendanceUseCases: useCases.attendanceUseCases });
    // Before soft delete, unique indexes counted every document. Replace any that are left.
    // Records that break a unique rule make this fail, which must not skip the steps below.
    try {
        const dropped = await replaceLegacyUniqueIndexes();
        if (dropped.length) console.log(`Replaced unique indexes: ${dropped.join(', ')}`);
    } catch (error) {
        console.log(`Could not update the unique indexes: ${error.message}`);
    }
    // Attendance on a date in the holiday table is a holiday, including records written before it was added.
    await useCases.holidayUseCases.markAttendance();
    // Permissions are enforced, so somebody must always be able to grant them.
    await useCases.authUseCases.ensureAdministratorsExist();
    const { granted } = await useCases.accessUseCases.ensureAccessManager();
    if (granted) console.log(`No administrator could manage access: gave full access to "${granted}"`);
    // An empty organization gets the standard departments and positions the employee forms offer.
    const organization = await useCases.positionUseCases.ensureDefaultOrganization();
    if (organization.departments || organization.positions) {
        console.log(`Created ${organization.departments} departments and ${organization.positions} positions`);
    }
    // A demo deployment fills in missing government ID numbers, contributions and the tax table.
    if (config.SEED_SAMPLE_PAYROLL) {
        const { employees, deductions, taxBrackets } = await useCases.payrollSeed.run();
        if (employees || deductions || taxBrackets) {
            console.log(`Sample payroll data: IDs for ${employees} employees, ${deductions} deductions, ${taxBrackets} tax brackets`);
        }
    }
    // Creates the standard onboarding or offboarding checklist when that stage has no requirements yet.
    return useCases.documentRequirementUseCases.ensureDefaultRequirements().then(({ created }) => {
        if (created) console.log(`Created ${created} default document requirements`);
    });
}).catch((error) =>{
    console.log(error);
});
