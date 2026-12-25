import { useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { toast } from "react-toastify";

import Field from "../../../Components/common/Field";
import WorkingHoursEditor from "../../../Components/common/WorkingHoursEditor";
import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import FormAlert from "../../../Components/auth/FormAlert";
import useDocCall from "../../../Hooks/useDocCall";
import { doctorProfileUpdated } from "../../../Features/authSlice";
import { hoursOrDefault, hoursProblem } from "../../../Helpers/hours";
import { profileSchema } from "../../../Helpers/forms";
import { initialsOf } from "../../../Components/dashboard/doctor/workspace/format";

const url = import.meta.env.VITE_BACKEND_URL;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png"];

const imageUrl = (profileImage) => (profileImage ? `${url}/${profileImage}` : "");

// Drops Mongo's _id so saved hours compare equal to edited ones.
const plainHours = (slots) => slots.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime }));

// A picked image: its file and a preview URL, freed when replaced or on leaving.
const useImagePick = () => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!preview.startsWith("blob:")) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const pick = (picked) => {
    if (!IMAGE_TYPES.includes(picked.type)) return "Choose a JPEG or PNG image.";
    if (picked.size > MAX_IMAGE_BYTES) return "Images must be 2 MB or smaller.";
    setFile(picked);
    setPreview(URL.createObjectURL(picked));
    return null;
  };

  const resetTo = useCallback((saved) => {
    setFile(null);
    setPreview(saved);
  }, []);

  return { file, preview, pick, resetTo };
};

const Profile = () => {
  const dispatch = useDispatch();
  const { getProfile, updateDoctor } = useDocCall();
  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [hours, setHours] = useState([]);
  const image = useImagePick();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: yupResolver(profileSchema),
    defaultValues: { firstname: "", lastname: "", specialization: "" },
  });

  const { resetTo } = image;
  const applyProfile = useCallback(
    (doctor) => {
      setProfile(doctor);
      reset({
        firstname: doctor.firstname || "",
        lastname: doctor.lastname || "",
        specialization: doctor.specialization || "",
      });
      setHours(plainHours(hoursOrDefault(doctor.availableSlots)));
      resetTo(imageUrl(doctor.profileImage));
    },
    [reset, resetTo]
  );

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((doctor) => {
        if (!cancelled) applyProfile(doctor);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [getProfile, applyProfile]);

  const hoursChanged =
    !!profile && JSON.stringify(hours) !== JSON.stringify(plainHours(hoursOrDefault(profile.availableSlots)));
  const hasChanges = isDirty || hoursChanged || !!image.file;

  const onSubmit = async (values) => {
    if (hoursProblem(hours)) return;
    const payload = new FormData();
    Object.entries(values).forEach(([key, value]) => payload.append(key, value.trim()));
    payload.append("availableSlots", JSON.stringify(hours));
    if (image.file) payload.append("image", image.file);
    try {
      const { doctor } = await updateDoctor(payload);
      applyProfile(doctor);
      dispatch(doctorProfileUpdated(doctor));
      toast.success("Profile saved.", { position: "top-center", autoClose: 1500 });
    } catch (error) {
      setError("root.server", { message: error?.response?.data?.error || "Couldn't save your profile. Try again." });
    }
  };

  const onImage = (e) => {
    const picked = e.target.files[0];
    e.target.value = "";
    if (!picked) return;
    const problem = image.pick(picked);
    if (problem) toast.error(problem, { position: "top-center" });
  };

  const [firstname, lastname] = watch(["firstname", "lastname"]);

  return (
    <DoctorShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Profile</h1>
        <p className="mt-2 text-[15px] text-forest-600">What patients see when they look for a doctor, and when they can book you.</p>
      </header>

      {loadError ? (
        <div className="rounded-[28px] bg-coral-100 p-5">Couldn&apos;t load your profile. Refresh the page to try again.</div>
      ) : !profile ? (
        <div className="rounded-[28px] bg-white p-6 text-forest-400">Loading…</div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
          <section className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-4" aria-labelledby="about-heading">
            <h2 id="about-heading" className="font-display text-xl font-bold tracking-[-0.03em]">About you</h2>
            <FormAlert message={errors.root?.server?.message} />
            <div className="flex items-center gap-4">
              {image.preview ? (
                <img src={image.preview} alt="Your photo" className="h-20 w-20 rounded-[22px] object-cover" />
              ) : (
                <span aria-hidden="true" className="h-20 w-20 rounded-[22px] bg-sage text-forest font-display text-2xl font-bold flex items-center justify-center">
                  {initialsOf(`${firstname} ${lastname}`)}
                </span>
              )}
              <label className="h-10 px-4 inline-flex items-center rounded-full bg-sage-100 text-sm font-semibold cursor-pointer hover:bg-sage-200 focus-within:outline focus-within:outline-2 focus-within:outline-coral">
                Change photo
                <input type="file" accept="image/jpeg,image/png" onChange={onImage} className="sr-only" />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="firstname" label="First name" regVal="firstname" register={register} errors={errors} />
              <Field name="lastname" label="Last name" regVal="lastname" register={register} errors={errors} />
            </div>
            <Field name="specialization" label="Specialty" regVal="specialization" register={register} errors={errors} />
            <Field name="email" label="Email" type="email" value={profile.email} disabled readOnly />
          </section>

          <section className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-4">
            <WorkingHoursEditor value={hours} onChange={setHours} />
            <div className="flex flex-wrap gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => applyProfile(profile)}
                disabled={!hasChanges || isSubmitting}
                className="h-11 px-5 rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200 disabled:opacity-50"
              >
                Discard changes
              </button>
              <button
                type="submit"
                disabled={!hasChanges || isSubmitting || !!hoursProblem(hours)}
                className="h-11 px-6 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-50"
              >
                {isSubmitting ? "Saving…" : "Save changes"}
              </button>
            </div>
          </section>
        </form>
      )}
    </DoctorShell>
  );
};

export default Profile;
