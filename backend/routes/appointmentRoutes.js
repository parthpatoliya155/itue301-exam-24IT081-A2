const express = require('express');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateAppointment = require('../middleware/validateAppointment');
const appointmentEvents = require('../events/appointmentEvents');

const router = express.Router();

const NEXT_STATUS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

// POST /api/v1/appointments (Patient only)
router.post(
  '/',
  authGuard,
  authorize('patient'),
  validateAppointment,
  async (req, res, next) => {
    try {
      const { doctorId, date, timeSlot, visitType } = req.body;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor || !doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: 'Doctor not found or currently unavailable',
        });
      }

      // Normalize date to UTC midnight so same-day bookings compare equal
      const parsedDate = new Date(date);
      const normalizedDate = new Date(
        Date.UTC(
          parsedDate.getUTCFullYear(),
          parsedDate.getUTCMonth(),
          parsedDate.getUTCDate()
        )
      );

      // Slot clash check (ignore cancelled appointments)
      const existingAppointment = await Appointment.findOne({
        doctorId,
        date: normalizedDate,
        timeSlot,
        status: { $ne: 'cancelled' },
      });

      if (existingAppointment) {
        return res.status(409).json({
          success: false,
          message: 'This time slot is already booked for the selected doctor',
        });
      }

      // Compute fee on server; ignore any fee sent by client
      const finalVisitType = visitType || 'in-person';
      const computedFee =
        finalVisitType === 'video'
          ? Math.round(doctor.consultationFee * 0.8)
          : doctor.consultationFee;

      const appointmentNo = `MS${Date.now()}${Math.floor(100 + Math.random() * 900)}`;

      const appointment = await Appointment.create({
        appointmentNo,
        patientId: req.user.id,
        doctorId,
        date: normalizedDate,
        timeSlot,
        visitType: finalVisitType,
        fee: computedFee,
        status: 'booked',
      });

      // Emit async reminder event without awaiting it
      appointmentEvents.emit('appointment-booked', {
        appointmentNo: appointment.appointmentNo,
        doctorName: doctor.name,
        date: normalizedDate.toISOString().split('T')[0],
        timeSlot: appointment.timeSlot,
      });

      return res.status(201).json({
        success: true,
        appointment,
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/v1/appointments/my (Patient only)
router.get('/my', authGuard, authorize('patient'), async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/appointments/:id/cancel (Owner only)
router.patch('/:id/cancel', authGuard, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: 'Only booked appointments can be cancelled',
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/appointments/:id/status (Doctor only - forward-only status transition)
router.patch('/:id/status', authGuard, authorize('doctor'), async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      });
    }

    const expectedNext = NEXT_STATUS[appointment.status];
    if (!expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Cannot advance appointment from status '${appointment.status}'`,
      });
    }

    // If caller provides a target status in body, enforce exact next step
    if (req.body && req.body.status && req.body.status !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition. Expected '${expectedNext}'`,
      });
    }

    appointment.status = expectedNext;
    await appointment.save();

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
