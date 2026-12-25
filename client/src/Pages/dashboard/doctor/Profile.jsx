import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { toast } from "react-toastify";

// Components
import Field from "../../../Components/common/Field";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import useDocCall from "../../../Hooks/useDocCall";
import { doctorProfileUpdated } from "../../../Features/authSlice";

import WorkingHoursEditor from "../../../Components/common/WorkingHoursEditor";
import { hoursOrDefault, hoursProblem } from "../../../Helpers/hours";

const url = import.meta.env.VITE_BACKEND_URL;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png"];

const imageUrl = (profileImage) => (profileImage ? `${url}/${profileImage}` : "");

// Drops Mongo's _id so saved hours compare equal to edited ones.
const plainHours = (slots) =>
  slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }));

const Profile = () => {
  const dispatch = useDispatch();
  const { getProfile, updateDoctor } = useDocCall();

  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    firstname: "",
    lastname: "",
    specialization: "",
  });
  const [hours, setHours] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  const applyProfile = (doctor) => {
    setProfile(doctor);
    setFormData({
      firstname: doctor.firstname || "",
      lastname: doctor.lastname || "",
      specialization: doctor.specialization || "",
    });
    setHours(plainHours(hoursOrDefault(doctor.availableSlots)));
    setImagePreview(imageUrl(doctor.profileImage));
    setSelectedFile(null);
  };

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((doctor) => {
        if (!cancelled) applyProfile(doctor);
      })
      .catch((error) => {
        console.error("Error loading profile:", error);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [getProfile]);

  // Free the temporary preview URL when it is replaced or the page closes.
  useEffect(() => {
    if (!imagePreview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Please choose a JPEG or PNG image.", { position: "top-center" });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Images must be 2 MB or smaller.", { position: "top-center" });
      return;
    }
    setSelectedFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const trimmed = {
    firstname: formData.firstname.trim(),
    lastname: formData.lastname.trim(),
    specialization: formData.specialization.trim(),
  };
  const hasChanges =
    !!profile &&
    (!!selectedFile ||
      trimmed.firstname !== profile.firstname ||
      trimmed.lastname !== profile.lastname ||
      trimmed.specialization !== profile.specialization ||
      JSON.stringify(hours) !== JSON.stringify(plainHours(hoursOrDefault(profile.availableSlots))));
  const isValid =
    trimmed.firstname && trimmed.lastname && trimmed.specialization && !hoursProblem(hours);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasChanges || !isValid || saving) return;

    const payload = new FormData();
    Object.entries(trimmed).forEach(([key, value]) => payload.append(key, value));
    payload.append("availableSlots", JSON.stringify(hours));
    if (selectedFile) payload.append("image", selectedFile);

    setSaving(true);
    try {
      const { doctor } = await updateDoctor(payload);
      applyProfile(doctor);
      dispatch(doctorProfileUpdated(doctor));
      toast.success("Profile saved!", { position: "top-center", autoClose: 1500 });
    } catch (error) {
      toast.error(error?.response?.data?.error || "Couldn't save your profile.", {
        position: "top-center",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    if (profile) applyProfile(profile);
  };

  const initials = `${formData.firstname.charAt(0)}${formData.lastname.charAt(0)}`.toUpperCase();

  return (
    <DoctorShell>
      <div className="flex">
        <div className="flex flex-col bg-white rounded-[28px] p-5 sm:p-6 space-y-7 w-full max-w-3xl">
          <div className="flex flex-col space-y-4">
            <h1 className="font-semibold text-2xl">Profile</h1>
            {loadError ? (
              <div className="p-6 rounded-2xl bg-white text-red-500">
                Couldn&apos;t load your profile. Please refresh the page.
              </div>
            ) : !profile ? (
              <div className="p-6 rounded-2xl bg-white text-gray-500">Loading…</div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="flex flex-col items-center p-6 rounded-2xl bg-white space-y-4"
              >
                <div className="flex flex-row items-center space-x-4 self-start">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Profile" className="h-20 w-20 rounded-full object-cover" />
                  ) : (
                    <div className="h-20 w-20 rounded-full bg-sage text-forest flex items-center justify-center text-2xl font-semibold">
                      {initials || "?"}
                    </div>
                  )}
                  <label
                    htmlFor="fileInput"
                    className="h-10 px-4 inline-flex items-center rounded-full bg-forest text-white text-sm font-semibold cursor-pointer hover:bg-forest-800"
                  >
                    Change Image
                  </label>
                  <input
                    type="file"
                    id="fileInput"
                    accept="image/jpeg,image/png"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </div>
                <div className="flex w-full space-x-4">
                  <Field
                    label="First name"
                    name="firstname"
                    value={formData.firstname}
                    placeholder="First name"
                    onChange={handleFieldChange}
                  />
                  <Field
                    label="Last name"
                    name="lastname"
                    value={formData.lastname}
                    placeholder="Last name"
                    onChange={handleFieldChange}
                  />
                </div>
                <Field
                  label="Email"
                  name="email"
                  type="email"
                  value={profile.email}
                  disabled
                  readOnly
                />
                <Field
                  label="Specialization"
                  name="specialization"
                  value={formData.specialization}
                  placeholder="Your specialization"
                  onChange={handleFieldChange}
                />
                <WorkingHoursEditor value={hours} onChange={setHours} />
                {!(trimmed.firstname && trimmed.lastname && trimmed.specialization) && (
                  <p className="text-xs italic text-red-500 self-start">
                    Name and specialization can&apos;t be empty.
                  </p>
                )}
                <div className="flex space-x-4 self-end">
                  <button
                    type="button"
                    onClick={handleDiscard}
                    disabled={!hasChanges || saving}
                    className="h-11 px-5 rounded-full bg-sage-100 text-forest text-sm font-semibold disabled:opacity-50"
                  >
                    Discard changes
                  </button>
                  <button
                    type="submit"
                    disabled={!hasChanges || !isValid || saving}
                    className="h-11 px-5 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </DoctorShell>
  );
};

export default Profile;
