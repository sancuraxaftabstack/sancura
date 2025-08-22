import React, { useState, useEffect } from 'react';
import { Settings, User, Clock, Calendar, Save, Plus, Trash2, Edit3, Star, MapPin, Phone, Mail, Award, Languages, Heart } from 'lucide-react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Card, CardContent, CardHeader } from './ui/Card';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';
import { supabase } from '../lib/supabase';
import { Doctor, Department, DoctorAvailability } from '../types';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'doctors' | 'departments' | 'general'>('doctors');
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDoctorModal, setShowDoctorModal] = useState(false);
  const [showDepartmentModal, setShowDepartmentModal] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [error, setError] = useState<string>('');

  // Doctor form state
  const [doctorForm, setDoctorForm] = useState({
    name: '',
    specialization: '',
    qualification: '',
    experience_years: 0,
    consultation_fee: 0,
    photo_url: '',
    bio: '',
    degrees: '',
    languages: '',
    phone: '',
    email: '',
    available_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
    available_hours: { start: '09:00', end: '17:00' },
    max_patients_per_day: 50,
    status: 'active' as const
  });

  // Department form state
  const [departmentForm, setDepartmentForm] = useState({
    name: '',
    display_name: '',
    description: '',
    consultation_fee: 0,
    average_consultation_time: 15,
    color_code: '#3B82F6',
    is_active: true
  });

  useEffect(() => {
    if (isOpen) {
      fetchDoctors();
      fetchDepartments();
    }
  }, [isOpen]);

  const fetchDoctors = async () => {
    try {
      const { data, error } = await supabase
        .from('doctors')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setDoctors(data || []);
    } catch (error) {
      console.error('Error fetching doctors:', error);
      setError('Failed to fetch doctors');
    }
  };

  const fetchDepartments = async () => {
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('display_name');
      
      if (error) throw error;
      setDepartments(data || []);
    } catch (error) {
      console.error('Error fetching departments:', error);
      setError('Failed to fetch departments');
    }
  };

  const handleSaveDoctor = async () => {
    setLoading(true);
    setError('');
    
    try {
      const doctorData = {
        ...doctorForm,
        degrees: doctorForm.degrees.split(',').map(d => d.trim()).filter(Boolean),
        languages: doctorForm.languages.split(',').map(l => l.trim()).filter(Boolean),
      };

      if (editingDoctor) {
        const { error } = await supabase
          .from('doctors')
          .update(doctorData)
          .eq('id', editingDoctor.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('doctors')
          .insert([doctorData]);
        
        if (error) throw error;
      }

      await fetchDoctors();
      setShowDoctorModal(false);
      resetDoctorForm();
    } catch (error) {
      console.error('Error saving doctor:', error);
      setError('Failed to save doctor');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDepartment = async () => {
    setLoading(true);
    setError('');
    
    try {
      if (editingDepartment) {
        const { error } = await supabase
          .from('departments')
          .update(departmentForm)
          .eq('id', editingDepartment.id);
        
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('departments')
          .insert([departmentForm]);
        
        if (error) throw error;
      }

      await fetchDepartments();
      setShowDepartmentModal(false);
      resetDepartmentForm();
    } catch (error) {
      console.error('Error saving department:', error);
      setError('Failed to save department');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDoctor = async (id: string) => {
    if (!confirm('Are you sure you want to delete this doctor?')) return;
    
    try {
      const { error } = await supabase
        .from('doctors')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      await fetchDoctors();
    } catch (error) {
      console.error('Error deleting doctor:', error);
      setError('Failed to delete doctor');
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!confirm('Are you sure you want to delete this department?')) return;
    
    try {
      const { error } = await supabase
        .from('departments')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      await fetchDepartments();
    } catch (error) {
      console.error('Error deleting department:', error);
      setError('Failed to delete department');
    }
  };

  const resetDoctorForm = () => {
    setDoctorForm({
      name: '',
      specialization: '',
      qualification: '',
      experience_years: 0,
      consultation_fee: 0,
      photo_url: '',
      bio: '',
      degrees: '',
      languages: '',
      phone: '',
      email: '',
      available_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      available_hours: { start: '09:00', end: '17:00' },
      max_patients_per_day: 50,
      status: 'active'
    });
    setEditingDoctor(null);
  };

  const resetDepartmentForm = () => {
    setDepartmentForm({
      name: '',
      display_name: '',
      description: '',
      consultation_fee: 0,
      average_consultation_time: 15,
      color_code: '#3B82F6',
      is_active: true
    });
    setEditingDepartment(null);
  };

  const openEditDoctor = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setDoctorForm({
      name: doctor.name,
      specialization: doctor.specialization,
      qualification: doctor.qualification || '',
      experience_years: doctor.experience_years || 0,
      consultation_fee: Number(doctor.consultation_fee) || 0,
      photo_url: doctor.photo_url || '',
      bio: doctor.bio || '',
      degrees: Array.isArray(doctor.degrees) ? doctor.degrees.join(', ') : '',
      languages: Array.isArray(doctor.languages) ? doctor.languages.join(', ') : '',
      phone: doctor.phone || '',
      email: doctor.email || '',
      available_days: doctor.available_days || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      available_hours: doctor.available_hours || { start: '09:00', end: '17:00' },
      max_patients_per_day: doctor.max_patients_per_day || 50,
      status: doctor.status || 'active'
    });
    setShowDoctorModal(true);
  };

  const openEditDepartment = (department: Department) => {
    setEditingDepartment(department);
    setDepartmentForm({
      name: department.name,
      display_name: department.display_name,
      description: department.description || '',
      consultation_fee: Number(department.consultation_fee) || 0,
      average_consultation_time: department.average_consultation_time || 15,
      color_code: department.color_code || '#3B82F6',
      is_active: department.is_active !== false
    });
    setShowDepartmentModal(true);
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Settings" size="xl">
      <div className="space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex space-x-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setActiveTab('doctors')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'doctors'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <User className="h-4 w-4 inline mr-2" />
            Doctors
          </button>
          <button
            onClick={() => setActiveTab('departments')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'departments'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Settings className="h-4 w-4 inline mr-2" />
            Departments
          </button>
          <button
            onClick={() => setActiveTab('general')}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'general'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Settings className="h-4 w-4 inline mr-2" />
            General
          </button>
        </div>

        {/* Doctors Tab */}
        {activeTab === 'doctors' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-gray-900">Manage Doctors</h3>
              <Button
                onClick={() => {
                  resetDoctorForm();
                  setShowDoctorModal(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Doctor
              </Button>
            </div>

            <div className="grid gap-4">
              {doctors.map((doctor) => (
                <Card key={doctor.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start space-x-4">
                        <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden">
                          {doctor.photo_url ? (
                            <img
                              src={doctor.photo_url}
                              alt={doctor.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="h-8 w-8 text-gray-400" />
                          )}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-900">{doctor.name}</h4>
                          <p className="text-sm text-gray-600">{doctor.specialization}</p>
                          <p className="text-sm text-gray-500">{doctor.qualification}</p>
                          <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                            <span className="flex items-center">
                              <Award className="h-3 w-3 mr-1" />
                              {doctor.experience_years} years
                            </span>
                            <span className="flex items-center">
                              <Heart className="h-3 w-3 mr-1" />
                              ₹{doctor.consultation_fee}
                            </span>
                            <span className={`px-2 py-1 rounded-full text-xs ${
                              doctor.status === 'active' 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {doctor.status}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDoctor(doctor)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteDoctor(doctor.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Departments Tab */}
        {activeTab === 'departments' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-gray-900">Manage Departments</h3>
              <Button
                onClick={() => {
                  resetDepartmentForm();
                  setShowDepartmentModal(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Department
              </Button>
            </div>

            <div className="grid gap-4">
              {departments.map((department) => (
                <Card key={department.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: department.color_code }}
                        />
                        <div>
                          <h4 className="font-semibold text-gray-900">{department.display_name}</h4>
                          <p className="text-sm text-gray-600">{department.description}</p>
                          <div className="flex items-center space-x-4 mt-1 text-xs text-gray-500">
                            <span>₹{department.consultation_fee} fee</span>
                            <span>{department.average_consultation_time} min avg</span>
                            <span className={`px-2 py-1 rounded-full ${
                              department.is_active 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {department.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDepartment(department)}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteDepartment(department.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* General Tab */}
        {activeTab === 'general' && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">General Settings</h3>
            <Card>
              <CardContent className="pt-4">
                <p className="text-gray-600">General settings will be implemented here.</p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Doctor Modal */}
      <Modal
        isOpen={showDoctorModal}
        onClose={() => setShowDoctorModal(false)}
        title={editingDoctor ? 'Edit Doctor' : 'Add Doctor'}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Full Name"
              value={doctorForm.name}
              onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
              required
            />
            <Input
              label="Specialization"
              value={doctorForm.specialization}
              onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Qualification"
              value={doctorForm.qualification}
              onChange={(e) => setDoctorForm({ ...doctorForm, qualification: e.target.value })}
            />
            <Input
              label="Experience (Years)"
              type="number"
              value={doctorForm.experience_years}
              onChange={(e) => setDoctorForm({ ...doctorForm, experience_years: parseInt(e.target.value) || 0 })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Consultation Fee (₹)"
              type="number"
              value={doctorForm.consultation_fee}
              onChange={(e) => setDoctorForm({ ...doctorForm, consultation_fee: parseFloat(e.target.value) || 0 })}
            />
            <Input
              label="Max Patients/Day"
              type="number"
              value={doctorForm.max_patients_per_day}
              onChange={(e) => setDoctorForm({ ...doctorForm, max_patients_per_day: parseInt(e.target.value) || 50 })}
            />
          </div>

          <Input
            label="Photo URL"
            value={doctorForm.photo_url}
            onChange={(e) => setDoctorForm({ ...doctorForm, photo_url: e.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Phone"
              value={doctorForm.phone}
              onChange={(e) => setDoctorForm({ ...doctorForm, phone: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={doctorForm.email}
              onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
            />
          </div>

          <Input
            label="Degrees (comma-separated)"
            value={doctorForm.degrees}
            onChange={(e) => setDoctorForm({ ...doctorForm, degrees: e.target.value })}
            placeholder="MBBS, MD, MS"
          />

          <Input
            label="Languages (comma-separated)"
            value={doctorForm.languages}
            onChange={(e) => setDoctorForm({ ...doctorForm, languages: e.target.value })}
            placeholder="English, Hindi, Tamil"
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Time"
              type="time"
              value={doctorForm.available_hours.start}
              onChange={(e) => setDoctorForm({ 
                ...doctorForm, 
                available_hours: { ...doctorForm.available_hours, start: e.target.value }
              })}
            />
            <Input
              label="End Time"
              type="time"
              value={doctorForm.available_hours.end}
              onChange={(e) => setDoctorForm({ 
                ...doctorForm, 
                available_hours: { ...doctorForm.available_hours, end: e.target.value }
              })}
            />
          </div>

          <Select
            label="Status"
            value={doctorForm.status}
            onChange={(value) => setDoctorForm({ ...doctorForm, status: value as 'active' | 'inactive' | 'on_leave' })}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'on_leave', label: 'On Leave' }
            ]}
          />

          <div className="flex space-x-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setShowDoctorModal(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveDoctor}
              loading={loading}
              className="flex-1"
            >
              {editingDoctor ? 'Update' : 'Add'} Doctor
            </Button>
          </div>
        </div>
      </Modal>

      {/* Department Modal */}
      <Modal
        isOpen={showDepartmentModal}
        onClose={() => setShowDepartmentModal(false)}
        title={editingDepartment ? 'Edit Department' : 'Add Department'}
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Department Name"
              value={departmentForm.name}
              onChange={(e) => setDepartmentForm({ ...departmentForm, name: e.target.value })}
              placeholder="cardiology"
              required
            />
            <Input
              label="Display Name"
              value={departmentForm.display_name}
              onChange={(e) => setDepartmentForm({ ...departmentForm, display_name: e.target.value })}
              placeholder="Cardiology"
              required
            />
          </div>

          <Input
            label="Description"
            value={departmentForm.description}
            onChange={(e) => setDepartmentForm({ ...departmentForm, description: e.target.value })}
            placeholder="Heart and cardiovascular care"
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Consultation Fee (₹)"
              type="number"
              value={departmentForm.consultation_fee}
              onChange={(e) => setDepartmentForm({ ...departmentForm, consultation_fee: parseFloat(e.target.value) || 0 })}
            />
            <Input
              label="Avg. Consultation Time (min)"
              type="number"
              value={departmentForm.average_consultation_time}
              onChange={(e) => setDepartmentForm({ ...departmentForm, average_consultation_time: parseInt(e.target.value) || 15 })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Color Code"
              type="color"
              value={departmentForm.color_code}
              onChange={(e) => setDepartmentForm({ ...departmentForm, color_code: e.target.value })}
            />
            <Select
              label="Status"
              value={departmentForm.is_active ? 'active' : 'inactive'}
              onChange={(value) => setDepartmentForm({ ...departmentForm, is_active: value === 'active' })}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' }
              ]}
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setShowDepartmentModal(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveDepartment}
              loading={loading}
              className="flex-1"
            >
              {editingDepartment ? 'Update' : 'Add'} Department
            </Button>
          </div>
        </div>
      </Modal>
    </Modal>
  );
};