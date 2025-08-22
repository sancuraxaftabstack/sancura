import React, { useState, useEffect } from 'react';
import { Calendar, Clock, User, MapPin, Phone, Mail, Star, Award, Languages, Stethoscope } from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { Card, CardContent, CardHeader } from './ui/Card';
import { Modal } from './ui/Modal';
import { supabase } from '../lib/supabase';
import { Doctor, Department, AppointmentSlot, AppointmentBookingRequest } from '../types';
import { formatDate, formatTime } from '../lib/utils';

interface AppointmentBookingProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: AppointmentBookingRequest) => Promise<void>;
  loading: boolean;
}

export const AppointmentBooking: React.FC<AppointmentBookingProps> = ({
  isOpen,
  onClose,
  onSubmit,
  loading
}) => {
  const [step, setStep] = useState<'department' | 'doctor' | 'datetime' | 'details'>('department');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [availableSlots, setAvailableSlots] = useState<AppointmentSlot[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<AppointmentSlot | null>(null);
  const [formData, setFormData] = useState<Partial<AppointmentBookingRequest>>({
    appointment_type: 'appointment',
    payment_mode: 'pay_at_clinic',
    priority_level: 'normal'
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      fetchDepartments();
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setStep('department');
    setSelectedDepartment(null);
    setSelectedDoctor(null);
    setSelectedDate('');
    setSelectedSlot(null);
    setFormData({
      appointment_type: 'appointment',
      payment_mode: 'pay_at_clinic',
      priority_level: 'normal'
    });
    setErrors({});
  };

  const fetchDepartments = async () => {
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;
      setDepartments(data || []);
    } catch (error) {
      console.error('Error fetching departments:', error);
    }
  };

  const fetchDoctorsByDepartment = async (departmentId: string) => {
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select(`
          *,
          department:departments(*),
          doctor_reviews(rating)
        `)
        .eq('department_id', departmentId)
        .eq('status', 'active')
        .order('name');

      if (error) throw error;
      
      // Calculate average rating for each doctor
      const doctorsWithRating = (data || []).map(doctor => ({
        ...doctor,
        rating: doctor.doctor_reviews?.length > 0 
          ? doctor.doctor_reviews.reduce((sum: number, review: any) => sum + review.rating, 0) / doctor.doctor_reviews.length
          : 4.5,
        total_reviews: doctor.doctor_reviews?.length || 0
      }));

      setDoctors(doctorsWithRating);
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  const fetchAvailableSlots = async (doctorId: string, date: string) => {
    try {
      const { data, error } = await supabase
        .rpc('get_available_slots', {
          p_doctor_id: doctorId,
          p_date: date
        });

      if (error) throw error;
      
      // Filter only available slots
      const availableSlots = (data || []).filter((slot: any) => slot.is_available);
      setAvailableSlots(availableSlots.map((slot: any) => ({
        id: slot.slot_id,
        doctor_id: doctorId,
        appointment_date: date,
        start_time: slot.start_time,
        end_time: slot.end_time,
        is_booked: !slot.is_available,
        slot_type: 'appointment' as const,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })));
    } catch (error) {
      console.error('Error fetching available slots:', error);
      setAvailableSlots([]);
    }
  };

  const handleDepartmentSelect = (department: Department) => {
    setSelectedDepartment(department);
    fetchDoctorsByDepartment(department.id);
    setStep('doctor');
  };

  const handleDoctorSelect = (doctor: Doctor) => {
    setSelectedDoctor(doctor);
    setStep('datetime');
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    if (selectedDoctor) {
      fetchAvailableSlots(selectedDoctor.id, date);
    }
  };

  const handleSlotSelect = (slot: AppointmentSlot) => {
    setSelectedSlot(slot);
    setStep('details');
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name?.trim()) newErrors.name = 'Name is required';
    if (!formData.age || formData.age < 1 || formData.age > 120) newErrors.age = 'Valid age is required';
    if (!formData.phone?.trim()) newErrors.phone = 'Phone number is required';
    if (formData.phone && formData.phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = 'Phone number must be at least 10 digits';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm() || !selectedSlot || !selectedDoctor || !selectedDepartment) return;

    const appointmentData: AppointmentBookingRequest = {
      ...formData,
      department: selectedDepartment.name,
      doctor_id: selectedDoctor.id,
      appointment_date: selectedDate,
      appointment_time: selectedSlot.start_time,
      appointment_type: 'appointment',
      slot_id: selectedSlot.id,
      name: formData.name!,
      age: formData.age!,
      phone: formData.phone!
    };

    await onSubmit(appointmentData);
  };

  const getMinDate = () => {
    return new Date().toISOString().split('T')[0];
  };

  const getMaxDate = () => {
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + 30); // 30 days from now
    return maxDate.toISOString().split('T')[0];
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-6">
      {['department', 'doctor', 'datetime', 'details'].map((stepName, index) => (
        <React.Fragment key={stepName}>
          <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
            step === stepName ? 'bg-blue-600 text-white' :
            ['department', 'doctor', 'datetime', 'details'].indexOf(step) > index ? 'bg-green-500 text-white' :
            'bg-gray-300 text-gray-600'
          }`}>
            {index + 1}
          </div>
          {index < 3 && (
            <div className={`w-12 h-1 mx-2 ${
              ['department', 'doctor', 'datetime', 'details'].indexOf(step) > index ? 'bg-green-500' : 'bg-gray-300'
            }`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );

  const renderDepartmentSelection = () => (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-center">Select Department</h3>
      <div className="grid md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
        {departments.map((dept) => (
          <Card 
            key={dept.id} 
            className="cursor-pointer hover:shadow-lg transition-all border-2 hover:border-blue-300"
            onClick={() => handleDepartmentSelect(dept)}
          >
            <CardContent className="pt-6">
              <div className="text-center">
                <div 
                  className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center text-white font-bold"
                  style={{ backgroundColor: dept.color_code }}
                >
                  {dept.display_name.charAt(0)}
                </div>
                <h4 className="font-semibold text-gray-900">{dept.display_name}</h4>
                <p className="text-sm text-gray-600 mt-1">{dept.description}</p>
                <p className="text-sm font-medium text-green-600 mt-2">₹{dept.consultation_fee}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderDoctorSelection = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Select Doctor</h3>
        <Button variant="outline" size="sm" onClick={() => setStep('department')}>
          Change Department
        </Button>
      </div>
      
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
        <p className="text-blue-800 text-sm">
          <strong>{selectedDepartment?.display_name}</strong> - {doctors.length} doctors available
        </p>
      </div>

      <div className="space-y-4 max-h-96 overflow-y-auto">
        {doctors.map((doctor) => (
          <Card 
            key={doctor.id}
            className="cursor-pointer hover:shadow-lg transition-all border-2 hover:border-blue-300"
            onClick={() => handleDoctorSelect(doctor)}
          >
            <CardContent className="pt-4">
              <div className="flex items-start space-x-4">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                  {doctor.photo_url ? (
                    <img 
                      src={doctor.photo_url} 
                      alt={doctor.name}
                      className="w-16 h-16 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-8 w-8 text-blue-600" />
                  )}
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-gray-900">{doctor.name}</h4>
                    <div className="flex items-center space-x-1">
                      <Star className="h-4 w-4 text-yellow-500 fill-current" />
                      <span className="text-sm font-medium">{doctor.rating?.toFixed(1)}</span>
                      <span className="text-xs text-gray-500">({doctor.total_reviews})</span>
                    </div>
                  </div>
                  
                  <div className="space-y-1 mt-2">
                    <div className="flex items-center text-sm text-gray-600">
                      <Award className="h-4 w-4 mr-2" />
                      {doctor.qualification} {doctor.degree && `• ${doctor.degree}`}
                    </div>
                    
                    <div className="flex items-center text-sm text-gray-600">
                      <Stethoscope className="h-4 w-4 mr-2" />
                      {doctor.experience_years} years experience
                    </div>
                    
                    {doctor.languages && doctor.languages.length > 0 && (
                      <div className="flex items-center text-sm text-gray-600">
                        <Languages className="h-4 w-4 mr-2" />
                        {doctor.languages.join(', ')}
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm font-medium text-green-600">₹{doctor.consultation_fee}</span>
                      <span className="text-xs text-gray-500">
                        Available: {doctor.available_hours.start} - {doctor.available_hours.end}
                      </span>
                    </div>
                  </div>
                  
                  {doctor.bio && (
                    <p className="text-sm text-gray-600 mt-2 line-clamp-2">{doctor.bio}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderDateTimeSelection = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Select Date & Time</h3>
        <Button variant="outline" size="sm" onClick={() => setStep('doctor')}>
          Change Doctor
        </Button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <User className="h-6 w-6 text-blue-600" />
          </div>
          <div>
            <p className="font-medium text-blue-900">{selectedDoctor?.name}</p>
            <p className="text-sm text-blue-700">{selectedDepartment?.display_name}</p>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Date
          </label>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => handleDateSelect(e.target.value)}
            min={getMinDate()}
            max={getMaxDate()}
            className="w-full"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Available Time Slots
          </label>
          {selectedDate ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {availableSlots.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {availableSlots.map((slot) => (
                    <Button
                      key={slot.id}
                      variant={selectedSlot?.id === slot.id ? 'primary' : 'outline'}
                      size="sm"
                      onClick={() => handleSlotSelect(slot)}
                      className="text-xs"
                    >
                      {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                    </Button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Clock className="h-12 w-12 text-gray-300 mx-auto mb-2" />
                  <p>No available slots for this date</p>
                  <p className="text-sm">Please select another date</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <Calendar className="h-12 w-12 text-gray-300 mx-auto mb-2" />
              <p>Please select a date first</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderDetailsForm = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Patient Details</h3>
        <Button variant="outline" size="sm" onClick={() => setStep('datetime')}>
          Change Time
        </Button>
      </div>

      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <h4 className="font-medium text-green-900 mb-2">Appointment Summary</h4>
        <div className="space-y-1 text-sm text-green-800">
          <p><strong>Doctor:</strong> {selectedDoctor?.name}</p>
          <p><strong>Department:</strong> {selectedDepartment?.display_name}</p>
          <p><strong>Date:</strong> {formatDate(selectedDate)}</p>
          <p><strong>Time:</strong> {selectedSlot && formatTime(selectedSlot.start_time)} - {selectedSlot && formatTime(selectedSlot.end_time)}</p>
          <p><strong>Fee:</strong> ₹{selectedDoctor?.consultation_fee}</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Input
          label="Full Name"
          value={formData.name || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          error={errors.name}
          placeholder="Enter your full name"
          required
        />

        <Input
          label="Age"
          type="number"
          value={formData.age || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, age: parseInt(e.target.value) || 0 }))}
          error={errors.age}
          placeholder="Enter your age"
          min="1"
          max="120"
          required
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Input
          label="Phone Number"
          type="tel"
          value={formData.phone || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
          error={errors.phone}
          placeholder="Enter your phone number"
          required
        />

        <Input
          label="Email (Optional)"
          type="email"
          value={formData.email || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
          placeholder="Enter your email"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Select
          label="Priority Level"
          value={formData.priority_level || 'normal'}
          onChange={(e) => setFormData(prev => ({ ...prev, priority_level: e.target.value as any }))}
          options={[
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'High Priority' },
            { value: 'urgent', label: 'Urgent' }
          ]}
        />

        <Select
          label="Payment Mode"
          value={formData.payment_mode || 'pay_at_clinic'}
          onChange={(e) => setFormData(prev => ({ ...prev, payment_mode: e.target.value as any }))}
          options={[
            { value: 'pay_at_clinic', label: 'Pay at Clinic' },
            { value: 'pay_now', label: 'Pay Now (Online)' }
          ]}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Additional Notes (Optional)
        </label>
        <textarea
          value={formData.patient_notes || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, patient_notes: e.target.value }))}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          rows={3}
          placeholder="Any specific symptoms, concerns, or requirements..."
        />
      </div>
    </div>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Book Appointment" size="xl">
      <div className="space-y-6">
        {renderStepIndicator()}

        {step === 'department' && renderDepartmentSelection()}
        {step === 'doctor' && renderDoctorSelection()}
        {step === 'datetime' && renderDateTimeSelection()}
        {step === 'details' && renderDetailsForm()}

        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={step === 'department' ? onClose : () => {
              if (step === 'doctor') setStep('department');
              else if (step === 'datetime') setStep('doctor');
              else if (step === 'details') setStep('datetime');
            }}
          >
            {step === 'department' ? 'Cancel' : 'Back'}
          </Button>

          {step === 'details' && (
            <Button
              onClick={handleSubmit}
              loading={loading}
              disabled={!selectedSlot || !formData.name || !formData.phone}
            >
              Book Appointment
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};