const translations = {
  REQUEST_INVALID: [
    "Check the information you sent.",
    "Revisa los datos enviados.",
  ],
  NOT_FOUND: ["Route not found.", "No se encontró la ruta."],
  INTERNAL: [
    "Couldn't complete the request.",
    "No se pudo completar la solicitud.",
  ],
  AUTH_INVALID: [
    "Your session is invalid or has expired.",
    "Tu sesión no es válida o ha caducado.",
  ],
  AUTH_REGISTERED_REQUIRED: [
    "Create your account to continue.",
    "Crea tu cuenta para continuar.",
  ],
  AUTH_ACCOUNT_DELETING: [
    "Your account is being deleted.",
    "Tu cuenta se está eliminando.",
  ],
  AUTH_CLAIM_INVALID: [
    "Couldn't transfer this guest account.",
    "No se pudo transferir esta cuenta de invitado.",
  ],
  AUTH_ALREADY_CLAIMED: [
    "This guest account has already been linked.",
    "Esta cuenta de invitado ya se vinculó.",
  ],
  AUTH_CLAIM_CONFLICT: [
    "The account already has a workout plan. Choose which plan to keep.",
    "La cuenta ya tiene un plan de entrenamiento. Elige cuál conservar.",
  ],
  AUTH_ANONYMOUS_NOT_FOUND: [
    "Guest account not found.",
    "No se encontró la cuenta de invitado.",
  ],
  BILLING_PREMIUM_REQUIRED: [
    "This feature requires Premium.",
    "Esta función requiere Premium.",
  ],
  BILLING_FREE_QUOTA_EXCEEDED: [
    "You've used all your free workouts.",
    "Has usado todos tus entrenamientos gratuitos.",
  ],
  BILLING_REGION_INVALID: ["Invalid region.", "Región no válida."],
  BILLING_STORE_UNAVAILABLE: [
    "The store is unavailable right now.",
    "La tienda no está disponible en este momento.",
  ],
  CATALOG_EXERCISE_NOT_FOUND: [
    "Exercise not found.",
    "No se encontró el ejercicio.",
  ],
  METHODOLOGY_NOT_FOUND: [
    "Training principle not found.",
    "No se encontró el principio de entrenamiento.",
  ],
  CREATOR_PLAN_NOT_FOUND: ["Plan not found.", "No se encontró el plan."],
  PROGRAM_NOT_FOUND: [
    "No workout plan found.",
    "No se encontró un plan de entrenamiento.",
  ],
  ACTIVITY_INVALID: [
    "Check the type, time and effort.",
    "Revisa el tipo, el tiempo y el esfuerzo.",
  ],
  ACTIVITY_LIMIT: [
    "Activity limit reached for this day.",
    "Límite de actividades en este día.",
  ],
  ACTIVITY_ID_CONFLICT: ["Duplicate log.", "Registro duplicado."],
  ACTIVITY_NOT_FOUND: ["Activity not found.", "Actividad no encontrada."],
  SUPPLEMENT_CONSENT_REQUIRED: [
    "Allow the use of health data to log supplements.",
    "Autoriza el uso de datos de salud para registrar suplementos.",
  ],
  SUPPLEMENT_INVALID: [
    "Check the name, dose and reminder.",
    "Revisa el nombre, la dosis y el recordatorio.",
  ],
  SUPPLEMENT_LIMIT: [
    "You've reached the maximum number of supplements.",
    "Ya registraste el máximo de suplementos.",
  ],
  SUPPLEMENT_ID_CONFLICT: ["Duplicate log.", "Registro duplicado."],
  SUPPLEMENT_NOT_FOUND: ["Supplement not found.", "Suplemento no encontrado."],
  WATER_CONSENT_REQUIRED: [
    "Allow the use of health data to log water.",
    "Autoriza el uso de datos de salud para registrar agua.",
  ],
  WATER_ID_CONFLICT: ["Duplicate log.", "Registro duplicado."],
  WATER_NOT_FOUND: ["Log not found.", "Registro no encontrado."],
  PROGRAM_NO_EXERCISES: [
    "No compatible exercises found.",
    "No se encontraron ejercicios compatibles.",
  ],
  TRAINING_NO_DAY: [
    "No workout is scheduled.",
    "No hay un entrenamiento programado.",
  ],
  TRAINING_NO_EXERCISES: [
    "No compatible exercises for this day.",
    "No hay ejercicios compatibles para este día.",
  ],
  TRAINING_SESSION_NOT_FOUND: [
    "Workout not found.",
    "No se encontró el entrenamiento.",
  ],
  TRAINING_ID_CONFLICT: [
    "Couldn't use that identifier.",
    "No se pudo usar ese identificador.",
  ],
  TRAINING_INVALID_TIME: [
    "That time is outside the workout session.",
    "La hora del registro está fuera de la sesión.",
  ],
  TRAINING_INVALID_COMMAND: [
    "Couldn't apply that workout change.",
    "No se pudo aplicar ese cambio en el entrenamiento.",
  ],
  TRAINING_NOT_COMPLETE: [
    "Finish the workout before requesting a summary.",
    "Termina el entrenamiento antes de pedir un resumen.",
  ],
  TRAINING_IN_PROGRESS: [
    "Finish the current workout before making this change.",
    "Termina el entrenamiento en curso antes de realizar este cambio.",
  ],
  GYM_NOT_FOUND: ["Gym not found.", "No se encontró el gimnasio."],
  GYM_ACTIVE: [
    "Activate another gym before deleting this one.",
    "Activa otro gimnasio antes de eliminar este.",
  ],
  GYM_TRAINING_ACTIVE: [
    "Finish the workout before changing your active gym.",
    "Termina el entrenamiento antes de cambiar el gimnasio activo.",
  ],
  GYM_INVALID: ["Check the gym details.", "Revisa los datos del gimnasio."],
  GYM_INVALID_LOCATION: ["Invalid location.", "Ubicación no válida."],
  GYM_INVALID_STACK: [
    "Check the machine's weight stack.",
    "Revisa las cargas de la máquina.",
  ],
  GYM_INVALID_IMAGE: [
    "Upload a valid JPEG photo.",
    "Sube una foto JPEG válida.",
  ],
  GYM_LIMIT: [
    "You've reached the gym limit.",
    "Alcanzaste el límite de gimnasios.",
  ],
  GYM_SCAN_LIMIT: [
    "You've reached today's scan limit. Enter the weights manually or try again tomorrow.",
    "Alcanzaste el límite de escaneos de hoy. Introduce las cargas manualmente o inténtalo mañana.",
  ],
  GYM_VISION_UNAVAILABLE: [
    "Photo scanning is unavailable. Check the weights manually.",
    "La lectura de fotos no está disponible. Comprueba las cargas manualmente.",
  ],
  INJURY_NOT_FOUND: [
    "Restriction not found.",
    "No se encontró la restricción.",
  ],
  INJURY_CHECKIN_NOT_DUE: [
    "The next check-in opens two weeks after your last response.",
    "El próximo seguimiento se habilita dos semanas después de tu última respuesta.",
  ],
  ACCOUNT_DELETING: ["Account unavailable.", "Cuenta no disponible."],
  ACCOUNT_EXPORT_NOT_FOUND: [
    "Export not found.",
    "No se encontró la exportación.",
  ],
  ACCOUNT_EXPORT_UNAVAILABLE: [
    "Data export is temporarily unavailable.",
    "La exportación de datos no está disponible por el momento.",
  ],
  ACCOUNT_NOT_FOUND: ["Account not found.", "No se encontró la cuenta."],
  AUTH_APPLE_IDENTITY_MISMATCH: [
    "This Apple account doesn't match your current account.",
    "Esta cuenta de Apple no coincide con tu cuenta actual.",
  ],
  AUTH_APPLE_REQUIRED: [
    "Sign in with Apple to confirm account deletion.",
    "Inicia sesión con Apple para confirmar la eliminación de la cuenta.",
  ],
  AUTH_APPLE_UNAVAILABLE: [
    "Sign in with Apple is unavailable right now.",
    "El inicio de sesión con Apple no está disponible por el momento.",
  ],
  AUTH_DELETE_UNAVAILABLE: [
    "Account deletion is temporarily unavailable. Try again.",
    "No se puede eliminar la cuenta por el momento. Inténtalo de nuevo.",
  ],
  AUTH_SERVICE_UNAVAILABLE: [
    "The account service is temporarily unavailable.",
    "El servicio de cuentas no está disponible por el momento.",
  ],
  BILLING_NOT_CONFIGURED: [
    "Billing is unavailable.",
    "El servicio de pagos no está disponible.",
  ],
  BILLING_WEBHOOK_UNAUTHORIZED: [
    "Webhook authorization failed.",
    "No se pudo autorizar el webhook.",
  ],
  HEALTH_CONSENT_REQUIRED: [
    "Allow the use of health data before recording injuries.",
    "Autoriza el uso de datos de salud antes de registrar lesiones.",
  ],
  INVALID_PHOTO: [
    "Upload a JPEG image no larger than 735 kB.",
    "Sube una imagen JPEG de hasta 735 kB.",
  ],
  INVALID_TIMEZONE: [
    "Select a valid time zone.",
    "Selecciona una zona horaria válida.",
  ],
  INVALID_WEEK_START: ["Choose a Monday.", "Elige un lunes."],
  NUTRITION_CONSENT_REQUIRED: [
    "Set up nutrition and grant consent before continuing.",
    "Configura la alimentación y da tu consentimiento antes de continuar.",
  ],
  NUTRITION_INVALID_IMAGE: [
    "Upload a valid JPEG photo.",
    "Sube una foto JPEG válida.",
  ],
  NUTRITION_LOOKUP_UNAVAILABLE: [
    "Product lookup is unavailable right now.",
    "La consulta de productos no está disponible por el momento.",
  ],
  NUTRITION_MEAL_NOT_FOUND: ["Meal not found.", "No se encontró la comida."],
  NUTRITION_NOT_ELIGIBLE: [
    "Nutrition is available only to adults with a workout plan.",
    "La función de alimentación solo está disponible para adultos con un plan de entrenamiento.",
  ],
  NUTRITION_PHOTO_LIMIT: [
    "You've reached today's analysis limit. Log the meal manually or try again tomorrow.",
    "Alcanzaste el límite de análisis de hoy. Registra la comida manualmente o inténtalo mañana.",
  ],
  ROUTINE_LIGHT_DAY_REQUIRED: [
    "With this many days a week, also pick cardio or mobility so one day stays light.",
    "Con tantos días a la semana, elige también cardio o movilidad para tener un día ligero.",
  ],
  NUTRITION_PHOTO_CORRECTION_REQUIRED: [
    "Say what the wrong food is.",
    "Di qué es el alimento equivocado.",
  ],
  NUTRITION_PHOTO_NOT_FOUND: [
    "Meal photo not found.",
    "No se encontró la foto de la comida.",
  ],
  NUTRITION_PRODUCT_NOT_FOUND: [
    "Product not found or missing nutrition facts.",
    "No se encontró el producto o falta información nutricional.",
  ],
  NUTRITION_VISION_UNAVAILABLE: [
    "Meal photo analysis is unavailable. You can still log the meal manually.",
    "El análisis de fotos no está disponible. Puedes registrar la comida manualmente.",
  ],
  PHOTO_LIMIT: [
    "Delete a photo before adding another.",
    "Elimina una foto antes de añadir otra.",
  ],
  PHOTO_NOT_FOUND: ["Photo not found.", "No se encontró la foto."],
  PHOTO_STORAGE_UNAVAILABLE: [
    "Photo storage is temporarily unavailable.",
    "El almacenamiento de fotos no está disponible por el momento.",
  ],
  PHOTO_TOO_LARGE: [
    "The photo exceeds the size limit.",
    "La foto supera el tamaño permitido.",
  ],
  PHOTO_UPLOAD_EXPIRED: [
    "The upload expired. Choose the photo again.",
    "La carga caducó. Vuelve a elegir la foto.",
  ],
  RATE_LIMIT: ["Try again in a minute.", "Inténtalo de nuevo en un minuto."],
  REVIEW_CHANGED: [
    "Refresh the review before applying the adjustment.",
    "Actualiza la revisión antes de aplicar el ajuste.",
  ],
  REVIEW_EXPIRED: ["Open the latest review.", "Abre la revisión más reciente."],
  REVIEW_NOT_FOUND: ["Review not found.", "No se encontró la revisión."],
  SHOPPING_ITEM_NOT_FOUND: [
    "Shopping list item not found.",
    "No se encontró el artículo de la lista de compras.",
  ],
  SOCIAL_CHALLENGE_TARGET: [
    "The target isn't valid for this challenge.",
    "La meta no es válida para este desafío.",
  ],
  SOCIAL_CONTENT_REJECTED: [
    "Revise the text or choose a different photo before posting.",
    "Revisa el texto o elige otra foto antes de publicar.",
  ],
  SOCIAL_GROUP_FULL: ["This group is full.", "Este grupo está lleno."],
  SOCIAL_GROUP_NOT_FOUND: [
    "Group or invitation not found.",
    "No se encontró el grupo o la invitación.",
  ],
  SOCIAL_GYM_NOT_SUGGESTIBLE: [
    "Add your gym's name to suggest the group.",
    "Añade el nombre de tu gimnasio para sugerir el grupo.",
  ],
  SOCIAL_HANDLE_TAKEN: [
    "This username is already taken.",
    "Ese nombre de usuario ya está en uso.",
  ],
  SOCIAL_INVALID_COMMENT: ["Write a comment.", "Escribe un comentario."],
  SOCIAL_INVALID_IMAGE: [
    "Upload a JPEG photo no larger than 735 kB.",
    "Sube una foto JPEG de hasta 735 kB.",
  ],
  SOCIAL_INVALID_POST: [
    "Write a message or attach a completed workout.",
    "Escribe un mensaje o adjunta un entrenamiento terminado.",
  ],
  SOCIAL_MODERATION_CONFLICT: [
    "You can't approve your own reported content.",
    "No puedes aprobar tu propio contenido denunciado.",
  ],
  SOCIAL_MODERATION_NOT_FOUND: [
    "Moderation review not found.",
    "No se encontró la revisión de moderación.",
  ],
  SOCIAL_MODERATION_UNAVAILABLE: [
    "Couldn't check the content. Try again.",
    "No se pudo verificar el contenido. Inténtalo de nuevo.",
  ],
  SOCIAL_POST_NOT_FOUND: ["Post not found.", "No se encontró la publicación."],
  SOCIAL_PROFILE_INVALID: [
    "Check your username and display name.",
    "Revisa tu nombre de usuario y tu nombre visible.",
  ],
  SOCIAL_PROFILE_NOT_FOUND: ["Profile not found.", "No se encontró el perfil."],
  SOCIAL_PROFILE_REQUIRED: [
    "Create a social profile before posting to followers.",
    "Crea un perfil social antes de publicar para tus seguidores.",
  ],
  STREAK_FREEZE_INELIGIBLE: [
    "No streak protection is available for that week.",
    "No hay protección de racha disponible para esa semana.",
  ],
} as const;

export type ErrorCode = keyof typeof translations;

type Locale = "pt-BR" | "en" | "es";

export function preferredLanguage(header: string | null): Locale {
  let best: Locale = "pt-BR";
  let highest = 0;
  for (const part of header?.split(",") ?? []) {
    const match =
      /^\s*([a-z]{1,8})(?:-[a-z\d]{1,8})*\s*(?:;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/i.exec(
        part,
      );
    const primary = match?.[1]?.toLowerCase();
    const quality = Number(match?.[2] ?? 1);
    if (primary !== "pt" && primary !== "en" && primary !== "es") continue;
    if (quality <= highest) continue;
    best = primary === "pt" ? "pt-BR" : primary;
    highest = quality;
  }
  return best;
}

export function errorCopy(
  header: string | null,
  code: ErrorCode,
  fallback: string,
) {
  const language = preferredLanguage(header);
  if (language === "pt-BR") return { language, message: fallback };
  return { language, message: translations[code][language === "en" ? 0 : 1] };
}
