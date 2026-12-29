import type { Locale } from "./index";

const names: Readonly<Record<string, readonly [string, string]>> = {
  "bench-press": ["Barbell bench press", "Press de banca con barra"],
  "barbell-row": ["Bent-over barbell row", "Remo inclinado con barra"],
  squat: ["Barbell back squat", "Sentadilla trasera con barra"],
  deadlift: ["Deadlift", "Peso muerto"],
  "incline-press": ["Incline dumbbell press", "Press inclinado con mancuernas"],
  pulldown: ["Neutral-grip lat pulldown", "Jalón al pecho con agarre neutro"],
  stiff: ["Stiff-leg deadlift", "Peso muerto con piernas semirrígidas"],
  "leg-press": ["45° leg press", "Prensa de piernas a 45°"],
  "leg-curl": ["Seated leg curl", "Curl femoral sentado"],
  "leg-extension": ["Leg extension", "Extensión de piernas"],
  calf: ["Standing calf raise", "Elevación de talones de pie"],
  "push-up": ["Push-up", "Flexión de brazos"],
  "one-arm-row": ["One-arm dumbbell row", "Remo a una mano con mancuerna"],
  "split-squat": ["Split squat", "Sentadilla dividida"],
  bridge: ["Glute bridge", "Puente de glúteos"],
  "lateral-raise": ["Lateral raise", "Elevación lateral"],
  curl: ["Barbell curl", "Curl de bíceps con barra"],
  "smith-squat": ["Smith machine squat", "Sentadilla en máquina Smith"],
  "decline-bench-press": ["Decline bench press", "Press de banca declinado"],
  "incline-bench-press": [
    "Incline barbell bench press",
    "Press de banca inclinado con barra",
  ],
  "dumbbell-bench-press": [
    "Flat dumbbell bench press",
    "Press de banca plano con mancuernas",
  ],
  "decline-dumbbell-press": [
    "Decline dumbbell press",
    "Press declinado con mancuernas",
  ],
  "smith-bench-press": [
    "Smith machine bench press",
    "Press de banca en máquina Smith",
  ],
  "smith-incline-press": [
    "Incline Smith machine press",
    "Press inclinado en máquina Smith",
  ],
  "cable-chest-press": ["Cable chest press", "Press de pecho en polea"],
  "band-chest-press": [
    "Resistance band chest press",
    "Press de pecho con banda elástica",
  ],
  "incline-push-up": ["Incline push-up", "Flexión inclinada"],
  "decline-push-up": ["Decline push-up", "Flexión declinada"],
  "knee-push-up": ["Knee push-up", "Flexión con rodillas apoyadas"],
  "close-grip-push-up": ["Close-grip push-up", "Flexión con manos juntas"],
  "dumbbell-fly": ["Dumbbell chest fly", "Aperturas con mancuernas"],
  "incline-dumbbell-fly": [
    "Incline dumbbell fly",
    "Aperturas inclinadas con mancuernas",
  ],
  "cable-crossover": ["Cable crossover", "Cruce de poleas"],
  "low-cable-fly": ["Low cable fly", "Aperturas en polea baja"],
  "band-fly": ["Resistance band chest fly", "Aperturas con banda elástica"],
  "dips-chest": [
    "Forward-leaning dip",
    "Fondos en paralelas con el torso inclinado",
  ],
  "svend-press": ["Plate Svend press", "Press Svend con disco"],
  "floor-press": ["Dumbbell floor press", "Press en el suelo con mancuernas"],
  "wide-pulldown": [
    "Wide-grip lat pulldown",
    "Jalón al pecho con agarre amplio",
  ],
  "close-pulldown": ["V-bar lat pulldown", "Jalón al pecho con agarre en V"],
  "underhand-pulldown": [
    "Underhand lat pulldown",
    "Jalón al pecho con agarre supino",
  ],
  "single-arm-pulldown": [
    "Single-arm cable pulldown",
    "Jalón unilateral en polea",
  ],
  "seated-cable-row": ["Seated cable row", "Remo sentado en polea baja"],
  "wide-cable-row": ["Wide-grip cable row", "Remo en polea con agarre amplio"],
  "straight-arm-pulldown": [
    "Straight-arm pulldown",
    "Jalón en polea con brazos extendidos",
  ],
  "pull-up": ["Overhand pull-up", "Dominada con agarre prono"],
  "chin-up": ["Chin-up", "Dominada con agarre supino"],
  "inverted-row": ["Inverted row", "Remo invertido"],
  "pendlay-row": ["Pendlay row", "Remo Pendlay"],
  "underhand-barbell-row": [
    "Underhand barbell row",
    "Remo inclinado con barra y agarre supino",
  ],
  "smith-row": [
    "Smith machine bent-over row",
    "Remo inclinado en máquina Smith",
  ],
  "chest-supported-row": [
    "Chest-supported row",
    "Remo con el pecho apoyado en banco",
  ],
  "dumbbell-row-bilateral": [
    "Bent-over dumbbell row",
    "Remo inclinado con mancuernas",
  ],
  "band-row": ["Resistance band row", "Remo con banda elástica"],
  "band-pulldown": ["Resistance band pulldown", "Jalón con banda elástica"],
  "face-pull": ["Face pull", "Face pull"],
  "band-face-pull": [
    "Resistance band face pull",
    "Face pull con banda elástica",
  ],
  "band-pull-apart": [
    "Band pull-apart",
    "Apertura horizontal con banda elástica",
  ],
  "t-bar-row": ["T-bar row", "Remo en barra T"],
  "dumbbell-pullover": ["Dumbbell pullover", "Pullover con mancuerna"],
  "rack-pull": ["Rack pull", "Peso muerto parcial en el rack"],
  shrug: ["Dumbbell shrug", "Encogimiento de hombros con mancuernas"],
  "barbell-shrug": ["Barbell shrug", "Encogimiento de hombros con barra"],
  "overhead-press": ["Barbell overhead press", "Press de hombros con barra"],
  "dumbbell-shoulder-press": [
    "Dumbbell shoulder press",
    "Press de hombros con mancuernas",
  ],
  "standing-dumbbell-press": [
    "Standing dumbbell shoulder press",
    "Press de hombros de pie con mancuernas",
  ],
  "arnold-press": ["Arnold press", "Press Arnold"],
  "smith-shoulder-press": [
    "Smith machine shoulder press",
    "Press de hombros en máquina Smith",
  ],
  "landmine-press": ["Landmine press", "Press landmine"],
  "band-shoulder-press": [
    "Resistance band shoulder press",
    "Press de hombros con banda elástica",
  ],
  "pike-push-up": ["Pike push-up", "Flexión en pica"],
  "cable-lateral-raise": ["Cable lateral raise", "Elevación lateral en polea"],
  "band-lateral-raise": [
    "Resistance band lateral raise",
    "Elevación lateral con banda elástica",
  ],
  "front-raise": ["Dumbbell front raise", "Elevación frontal con mancuernas"],
  "plate-front-raise": ["Plate front raise", "Elevación frontal con disco"],
  "rear-delt-fly": [
    "Dumbbell reverse fly",
    "Aperturas inversas con mancuernas",
  ],
  "cable-rear-delt-fly": ["Cable reverse fly", "Aperturas inversas en polea"],
  "upright-row-cable": ["Cable upright row", "Remo al mentón en polea"],
  "barbell-curl": [
    "Straight-bar biceps curl",
    "Curl de bíceps con barra recta",
  ],
  "hammer-curl": ["Hammer curl", "Curl martillo"],
  "incline-curl": ["Incline curl", "Curl inclinado"],
  "concentration-curl": ["Concentration curl", "Curl concentrado"],
  "preacher-curl": ["Dumbbell preacher curl", "Curl Scott con mancuerna"],
  "cable-curl": ["Cable biceps curl", "Curl de bíceps en polea"],
  "band-curl": ["Resistance band curl", "Curl con banda elástica"],
  "ez-curl": ["EZ-bar curl", "Curl con barra Z"],
  "reverse-curl": ["Reverse curl", "Curl inverso"],
  "triceps-pushdown": [
    "Cable triceps pushdown",
    "Extensión de tríceps en polea",
  ],
  "rope-pushdown": [
    "Rope triceps pushdown",
    "Extensión de tríceps en polea con cuerda",
  ],
  "overhead-cable-extension": [
    "Overhead cable triceps extension",
    "Extensión de tríceps sobre la cabeza en polea",
  ],
  "dumbbell-overhead-extension": [
    "Overhead dumbbell triceps extension",
    "Extensión de tríceps sobre la cabeza con mancuerna",
  ],
  "skull-crusher": ["Lying triceps extension", "Extensión de tríceps tumbado"],
  "dumbbell-skull-crusher": [
    "Lying dumbbell triceps extension",
    "Extensión de tríceps tumbado con mancuernas",
  ],
  "triceps-kickback": ["Triceps kickback", "Patada de tríceps"],
  "bench-dip": ["Bench dip", "Fondos en banco"],
  "band-pushdown": [
    "Resistance band triceps pushdown",
    "Extensión de tríceps con banda elástica",
  ],
  "close-grip-bench": [
    "Close-grip bench press",
    "Press de banca con agarre cerrado",
  ],
  "wrist-curl": ["Wrist curl", "Flexión de muñeca"],
  "reverse-wrist-curl": ["Reverse wrist curl", "Extensión de muñeca"],
  "dead-hang": ["Dead hang", "Colgarse de la barra"],
  "neck-machine": ["Neck machine", "Cuello en máquina"],
  "neck-harness-extension": [
    "Neck harness extension",
    "Extensión de cuello con arnés",
  ],
  "neck-flexion-plate": ["Plate neck flexion", "Flexión de cuello con disco"],
  "neck-extension-plate": [
    "Plate neck extension",
    "Extensión de cuello con disco",
  ],
  "band-neck-isometric": [
    "Banded neck isometric",
    "Isometría de cuello con banda",
  ],
  "band-hip-abduction": [
    "Banded hip abduction",
    "Abducción de cadera con banda",
  ],
  "front-squat": ["Front squat", "Sentadilla frontal"],
  "goblet-squat": ["Goblet squat", "Sentadilla goblet"],
  "box-squat": ["Box squat", "Sentadilla a banco"],
  "bodyweight-squat": ["Bodyweight squat", "Sentadilla sin carga"],
  "dumbbell-squat": ["Dumbbell squat", "Sentadilla con mancuernas"],
  "band-squat": ["Resistance band squat", "Sentadilla con banda elástica"],
  "bulgarian-split-squat": ["Bulgarian split squat", "Sentadilla búlgara"],
  "dumbbell-bulgarian": [
    "Dumbbell Bulgarian split squat",
    "Sentadilla búlgara con mancuernas",
  ],
  "walking-lunge": ["Walking lunge", "Zancada caminando"],
  "reverse-lunge": ["Reverse lunge", "Zancada hacia atrás"],
  "step-up": ["Bench step-up", "Subida al banco"],
  "smith-lunge": ["Smith machine lunge", "Zancada en máquina Smith"],
  "hack-squat-smith": [
    "Smith machine hack squat",
    "Sentadilla hack en máquina Smith",
  ],
  "leg-press-narrow": [
    "Close-stance leg press",
    "Prensa de piernas con pies juntos",
  ],
  "single-leg-press": ["Single-leg press", "Prensa unilateral"],
  "single-leg-extension": [
    "Single-leg extension",
    "Extensión unilateral de pierna",
  ],
  "sissy-squat": ["Assisted sissy squat", "Sentadilla sissy asistida"],
  "wall-sit": ["Wall sit", "Sentadilla isométrica en pared"],
  "seated-calf": [
    "Seated dumbbell calf raise",
    "Elevación de talones sentado con mancuernas",
  ],
  "single-leg-calf": [
    "Single-leg calf raise",
    "Elevación de talón a una pierna",
  ],
  "leg-press-calf": ["Leg press calf raise", "Elevación de talones en prensa"],
  "smith-calf": [
    "Smith machine calf raise",
    "Elevación de talones en máquina Smith",
  ],
  "dumbbell-calf": [
    "Standing dumbbell calf raise",
    "Elevación de talones de pie con mancuernas",
  ],
  "romanian-deadlift": ["Romanian deadlift", "Peso muerto rumano"],
  "sumo-deadlift": ["Sumo deadlift", "Peso muerto sumo"],
  "trap-bar-style-deadlift": [
    "Dumbbell deadlift",
    "Peso muerto con mancuernas",
  ],
  "single-leg-rdl": [
    "Single-leg Romanian deadlift",
    "Peso muerto rumano unilateral",
  ],
  "smith-rdl": [
    "Smith machine Romanian deadlift",
    "Peso muerto rumano en máquina Smith",
  ],
  "good-morning": ["Barbell good morning", "Buenos días con barra"],
  "hip-thrust": ["Barbell hip thrust", "Empuje de cadera con barra"],
  "dumbbell-hip-thrust": [
    "Dumbbell hip thrust",
    "Empuje de cadera con mancuerna",
  ],
  "smith-hip-thrust": [
    "Smith machine hip thrust",
    "Empuje de cadera en máquina Smith",
  ],
  "single-leg-bridge": [
    "Single-leg glute bridge",
    "Puente de glúteos unilateral",
  ],
  "band-glute-bridge": [
    "Resistance band glute bridge",
    "Puente de glúteos con banda elástica",
  ],
  "cable-pull-through": ["Cable pull-through", "Pull-through en polea"],
  "cable-kickback": ["Cable glute kickback", "Patada de glúteo en polea"],
  "band-kickback": [
    "Resistance band glute kickback",
    "Patada de glúteo con banda elástica",
  ],
  "single-leg-curl": ["Single-leg curl", "Curl femoral unilateral"],
  "dumbbell-leg-curl": ["Dumbbell leg curl", "Curl femoral con mancuerna"],
  "nordic-curl": ["Assisted Nordic hamstring curl", "Curl nórdico asistido"],
  "back-extension": ["Bench back extension", "Extensión lumbar en banco"],
  "kettlebell-style-swing": ["Dumbbell swing", "Balanceo con mancuerna"],
  "lateral-band-walk": [
    "Lateral band walk",
    "Caminata lateral con banda elástica",
  ],
  clamshell: ["Banded clamshell", "Abducción lateral con banda elástica"],
  "cable-hip-abduction": [
    "Cable hip abduction",
    "Abducción de cadera en polea",
  ],
  plank: ["Plank", "Plancha"],
  "side-plank": ["Side plank", "Plancha lateral"],
  "dead-bug": ["Dead bug", "Bicho muerto"],
  "bird-dog": ["Bird dog", "Extensión alterna en cuadrupedia"],
  crunch: ["Abdominal crunch", "Encogimiento abdominal"],
  "reverse-crunch": ["Reverse crunch", "Encogimiento abdominal inverso"],
  "hanging-knee-raise": [
    "Hanging knee raise",
    "Elevación de rodillas en barra",
  ],
  "cable-crunch": ["Cable crunch", "Encogimiento abdominal en polea"],
  "pallof-press": ["Pallof press", "Press Pallof"],
  "band-pallof-press": [
    "Resistance band Pallof press",
    "Press Pallof con banda elástica",
  ],
  "russian-twist": ["Russian twist", "Giro ruso"],
  "farmer-carry": ["Farmer's carry", "Paseo del granjero"],
  "suitcase-carry": ["Suitcase carry", "Caminata unilateral con mancuerna"],
  "ab-wheel-barbell": ["Barbell rollout", "Deslizamiento abdominal con barra"],
  "mountain-climber": ["Mountain climber", "Escalador"],
  "hollow-hold": ["Hollow body hold", "Posición hueca isométrica"],
  // Mobility library
  "hip-flexor-stretch": [
    "Hip flexor stretch",
    "Estiramiento del flexor de cadera",
  ],
  "hamstring-stretch": ["Hamstring stretch", "Estiramiento de isquiotibiales"],
  "calf-stretch": ["Wall calf stretch", "Estiramiento de gemelo en la pared"],
  "figure-four": [
    "Figure-four glute stretch",
    "Estiramiento de glúteo en figura 4",
  ],
  "deep-squat-hold": ["Deep squat hold", "Sentadilla profunda sostenida"],
  "quad-stretch": [
    "Standing quad stretch",
    "Estiramiento de cuádriceps de pie",
  ],
  "doorway-chest": [
    "Doorway chest stretch",
    "Estiramiento de pecho en el marco",
  ],
  "lat-stretch": ["Lat stretch", "Estiramiento de dorsal"],
  "cross-body-shoulder": [
    "Cross-body shoulder stretch",
    "Estiramiento de hombro cruzado",
  ],
  "triceps-stretch": ["Triceps stretch", "Estiramiento de tríceps"],
  "thoracic-rotation": [
    "Thoracic rotation on the floor",
    "Rotación torácica en el suelo",
  ],
  "cat-cow": ["Cat-cow", "Gato-vaca"],
  "childs-pose": ["Child's pose", "Postura del niño"],
};

const muscles: Readonly<Record<string, readonly [string, string]>> = {
  Peito: ["Chest", "Pecho"],
  Costas: ["Back", "Espalda"],
  Pernas: ["Legs", "Piernas"],
  Posterior: ["Posterior chain", "Cadena posterior"],
  Ombros: ["Shoulders", "Hombros"],
  Braços: ["Arms", "Brazos"],
  Core: ["Core", "Zona media"],
  Antebraço: ["Forearms", "Antebrazos"],
  Pescoço: ["Neck", "Cuello"],
  Glúteos: ["Glutes", "Glúteos"],
};

export function exerciseName(
  locale: Locale,
  exercise: { id: string; name: string },
) {
  if (locale === "pt-BR" || !Object.hasOwn(names, exercise.id))
    return exercise.name;
  return names[exercise.id]?.[locale === "en" ? 0 : 1] ?? exercise.name;
}

export function muscleName(locale: Locale, muscle: string) {
  if (locale === "pt-BR" || !Object.hasOwn(muscles, muscle)) return muscle;
  return muscles[muscle]?.[locale === "en" ? 0 : 1] ?? muscle;
}
