import type { Locale } from "./index";

// Match the source copy so changed instructions cannot silently inherit stale translations.
const steps: Readonly<Record<string, readonly [string, string]>> = {
  "Apoie os pés no chão e firme as escápulas.": [
    "Plant your feet on the floor and stabilize your shoulder blades.",
    "Apoya los pies en el suelo y estabiliza las escápulas.",
  ],
  "Desça a barra com controle. Retorne sem perder o apoio.": [
    "Lower the bar under control. Press it back up without losing your support.",
    "Baja la barra con control. Vuelve a subirla sin perder el apoyo.",
  ],
  "Incline o tronco sem arredondar as costas.": [
    "Lean forward without rounding your back.",
    "Inclina el tronco sin redondear la espalda.",
  ],
  "Puxe a barra em direção à cintura.": [
    "Pull the bar toward your waist.",
    "Tira de la barra hacia la cintura.",
  ],
  "Firme os pés e estabilize o tronco.": [
    "Plant your feet firmly and brace your torso.",
    "Apoya bien los pies y estabiliza el tronco.",
  ],
  "Flexione quadris e joelhos até uma amplitude confortável.": [
    "Bend your hips and knees through a comfortable range of motion.",
    "Flexiona las caderas y las rodillas hasta una amplitud cómoda.",
  ],
  "Posicione a barra sobre o meio do pé.": [
    "Position the bar over the middle of your feet.",
    "Coloca la barra sobre la parte media de los pies.",
  ],
  "Empurre o chão e estenda os quadris sem puxar com os braços.": [
    "Push through the floor and extend your hips without pulling with your arms.",
    "Empuja el suelo y extiende las caderas sin tirar con los brazos.",
  ],
  "Ajuste a inclinação do banco antes de pegar os halteres.": [
    "Adjust the bench angle before picking up the dumbbells.",
    "Ajusta la inclinación del banco antes de coger las mancuernas.",
  ],
  "Desça os halteres sob controle e suba sem bater um no outro.": [
    "Lower the dumbbells under control and press them up without letting them touch.",
    "Baja las mancuernas con control y súbelas sin que choquen.",
  ],
  "Ajuste o apoio das coxas.": [
    "Adjust the thigh pad.",
    "Ajusta el apoyo de los muslos.",
  ],
  "Leve os cotovelos para baixo sem balançar o tronco.": [
    "Drive your elbows down without swinging your torso.",
    "Lleva los codos hacia abajo sin balancear el tronco.",
  ],
  "Mantenha uma leve flexão dos joelhos.": [
    "Keep a slight bend in your knees.",
    "Mantén las rodillas ligeramente flexionadas.",
  ],
  "Leve os quadris para trás e mantenha os halteres perto das pernas.": [
    "Push your hips back and keep the dumbbells close to your legs.",
    "Lleva las caderas hacia atrás y mantén las mancuernas cerca de las piernas.",
  ],
  "Firme os pés na plataforma.": [
    "Plant your feet firmly on the platform.",
    "Apoya bien los pies en la plataforma.",
  ],
  "Desça sem perder o contato do quadril com o banco.": [
    "Lower the weight without letting your hips lift off the seat.",
    "Baja sin despegar las caderas del asiento.",
  ],
  "Alinhe os joelhos ao eixo da máquina.": [
    "Line up your knees with the machine's pivot.",
    "Alinea las rodillas con el eje de la máquina.",
  ],
  "Flexione os joelhos e controle a volta.": [
    "Bend your knees and control the return.",
    "Flexiona las rodillas y controla el regreso.",
  ],
  "Estenda os joelhos sem impulso.": [
    "Straighten your knees without using momentum.",
    "Extiende las rodillas sin tomar impulso.",
  ],
  "Segure num apoio estável.": [
    "Hold on to a stable support.",
    "Sujétate a un apoyo estable.",
  ],
  "Eleve os calcanhares e desça devagar.": [
    "Raise your heels, then lower them slowly.",
    "Eleva los talones y bájalos despacio.",
  ],
  "Alinhe cabeça, tronco e quadril.": [
    "Keep your head, torso and hips aligned.",
    "Mantén alineados la cabeza, el tronco y las caderas.",
  ],
  "Flexione os cotovelos e suba mantendo a postura.": [
    "Bend your elbows and press back up while keeping your body aligned.",
    "Flexiona los codos y vuelve a subir sin perder la postura.",
  ],
  "Apoie a mão livre numa superfície firme.": [
    "Rest your free hand on a stable surface.",
    "Apoya la mano libre en una superficie firme.",
  ],
  "Remate com o cotovelo próximo ao tronco sem girar o corpo.": [
    "Finish the pull with your elbow near your torso, without twisting.",
    "Termina el remo con el codo cerca del tronco, sin girar el cuerpo.",
  ],
  "Adote uma base dividida estável.": [
    "Take a stable split stance.",
    "Coloca un pie delante del otro en una posición estable.",
  ],
  "Flexione os joelhos sem perder o equilíbrio.": [
    "Bend your knees without losing your balance.",
    "Flexiona las rodillas sin perder el equilibrio.",
  ],
  "Deite com os pés apoiados e joelhos flexionados.": [
    "Lie down with your feet planted and knees bent.",
    "Túmbate con los pies apoyados y las rodillas flexionadas.",
  ],
  "Eleve o quadril sem arquear a lombar.": [
    "Raise your hips without arching your lower back.",
    "Eleva las caderas sin arquear la zona lumbar.",
  ],
  "Eleve os braços até uma altura confortável.": [
    "Raise your arms to a comfortable height.",
    "Eleva los brazos hasta una altura cómoda.",
  ],
  "Desça sem soltar o peso.": [
    "Lower the weight without letting it drop.",
    "Baja sin dejar caer el peso.",
  ],
  "Mantenha os cotovelos junto ao tronco.": [
    "Keep your elbows close to your torso.",
    "Mantén los codos junto al tronco.",
  ],
  "Flexione os braços e desça devagar.": [
    "Bend your elbows, then lower the weight slowly.",
    "Flexiona los codos y baja el peso despacio.",
  ],
  "Ajuste os travamentos antes da série.": [
    "Set the safety stops before the set.",
    "Ajusta los topes de seguridad antes de la serie.",
  ],
  "Desça de forma controlada.": [
    "Lower under control.",
    "Baja de forma controlada.",
  ],
  "Estabilize as escápulas e mantenha os punhos alinhados aos cotovelos.": [
    "Stabilize your shoulder blades and keep your wrists aligned with your elbows.",
    "Estabiliza las escápulas y mantén las muñecas alineadas con los codos.",
  ],
  "Respire de forma ritmada e pare se sentir dor.": [
    "Breathe steadily and stop if you feel pain.",
    "Respira de forma regular y detente si sientes dolor.",
  ],
  "Fixe os cotovelos e mova apenas o antebraço.": [
    "Keep your elbows still and move only your forearms.",
    "Mantén los codos fijos y mueve solo los antebrazos.",
  ],
  "Mantenha os cotovelos levemente flexionados durante todo o arco.": [
    "Keep a slight bend in your elbows throughout the movement.",
    "Mantén los codos ligeramente flexionados durante todo el movimiento.",
  ],
  "Mantenha o tronco firme e inicie o movimento pelas escápulas.": [
    "Keep your torso steady and start the movement with your shoulder blades.",
    "Mantén el tronco firme e inicia el movimiento con las escápulas.",
  ],
  "Leve o quadril para trás com a coluna neutra.": [
    "Push your hips back while keeping your spine neutral.",
    "Lleva las caderas hacia atrás manteniendo la columna neutra.",
  ],
  "Contraia o abdome e evite arquear a lombar.": [
    "Brace your abs and avoid arching your lower back.",
    "Activa el abdomen y evita arquear la zona lumbar.",
  ],
  "Mantenha os cotovelos próximos ao corpo.": [
    "Keep your elbows close to your body.",
    "Mantén los codos cerca del cuerpo.",
  ],
  "Distribua o peso no pé inteiro e mantenha os joelhos na direção dos pés.": [
    "Distribute your weight across your whole foot and keep your knees tracking in the direction of your feet.",
    "Reparte el peso por todo el pie y mantén las rodillas orientadas en la misma dirección que los pies.",
  ],
  "Apoie a parte da frente do pé e controle a amplitude.": [
    "Support yourself on the balls of your feet and control your range of motion.",
    "Apoya la parte delantera de los pies y controla la amplitud.",
  ],
  "Mantenha a respiração e a pelve estável durante todo o movimento.": [
    "Keep breathing and hold your pelvis steady throughout the movement.",
    "Sigue respirando y mantén la pelvis estable durante todo el movimiento.",
  ],
  "Desça a barra até a parte baixa do peito.": [
    "Lower the bar to your lower chest.",
    "Baja la barra hasta la parte baja del pecho.",
  ],
  "Desça a barra até a parte alta do peito.": [
    "Lower the bar to your upper chest.",
    "Baja la barra hasta la parte alta del pecho.",
  ],
  "Desça os halteres ao lado do peito e suba juntando-os.": [
    "Lower the dumbbells beside your chest, then bring them together as you press up.",
    "Baja las mancuernas a los lados del pecho y acércalas al subir.",
  ],
  "Mantenha os pés presos e desça com controle.": [
    "Keep your feet secured and lower under control.",
    "Mantén los pies sujetos y baja con control.",
  ],
  "Ajuste o banco para a barra descer sobre o meio do peito.": [
    "Position the bench so the bar lowers over the middle of your chest.",
    "Coloca el banco de modo que la barra baje hacia el centro del pecho.",
  ],
  "Ajuste o banco a cerca de 30 graus.": [
    "Set the bench to about 30 degrees.",
    "Ajusta el banco a unos 30 grados.",
  ],
  "Dê um passo à frente e empurre os cabos à frente do peito.": [
    "Step forward and press the cable handles out in front of your chest.",
    "Da un paso al frente y empuja los agarres de las poleas por delante del pecho.",
  ],
  "Prenda o elástico atrás das costas e empurre à frente.": [
    "Secure the band behind your back and press forward.",
    "Sujeta la banda detrás de la espalda y empuja hacia delante.",
  ],
  "Apoie as mãos no banco e mantenha o corpo alinhado.": [
    "Place your hands on the bench and keep your body aligned.",
    "Apoya las manos en el banco y mantén el cuerpo alineado.",
  ],
  "Apoie os pés no banco e desça o peito com controle.": [
    "Place your feet on the bench and lower your chest under control.",
    "Apoya los pies en el banco y baja el pecho con control.",
  ],
  "Alinhe ombros, quadril e joelhos.": [
    "Keep your shoulders, hips and knees in line.",
    "Alinea los hombros, las caderas y las rodillas.",
  ],
  "Mãos alinhadas aos ombros e cotovelos junto ao corpo.": [
    "Keep your hands in line with your shoulders and your elbows close to your body.",
    "Mantén las manos alineadas con los hombros y los codos cerca del cuerpo.",
  ],
  "Abra os braços até sentir alongar o peito, sem dor no ombro.": [
    "Open your arms until you feel a stretch in your chest, without shoulder pain.",
    "Abre los brazos hasta sentir un estiramiento en el pecho, sin dolor en los hombros.",
  ],
  "Banco a cerca de 30 graus; feche os halteres acima do peito.": [
    "Set the bench to about 30 degrees and bring the dumbbells together above your chest.",
    "Ajusta el banco a unos 30 grados y acerca las mancuernas por encima del pecho.",
  ],
  "Cruze as mãos à frente do corpo e retorne devagar.": [
    "Cross your hands in front of your body and return slowly.",
    "Cruza las manos delante del cuerpo y vuelve despacio.",
  ],
  "Leve as mãos de baixo para cima até a altura do peito.": [
    "Bring your hands up from below to chest height.",
    "Eleva las manos desde abajo hasta la altura del pecho.",
  ],
  "Feche os braços à frente mantendo a tensão do elástico.": [
    "Bring your arms together in front of you while keeping tension on the band.",
    "Junta los brazos delante del cuerpo sin perder la tensión de la banda.",
  ],
  "Incline o tronco à frente e desça só até onde o ombro tolerar.": [
    "Lean forward and lower only as far as your shoulders can comfortably tolerate.",
    "Inclina el tronco hacia delante y baja solo hasta donde te resulte cómodo para los hombros.",
  ],
  "Pressione a anilha entre as mãos e estenda os braços.": [
    "Squeeze the plate between your hands and extend your arms.",
    "Presiona el disco entre las manos y extiende los brazos.",
  ],
  "Deite no chão e desça até os tríceps tocarem o solo.": [
    "Lie on the floor and lower until your triceps touch it.",
    "Túmbate en el suelo y baja hasta que los tríceps lo toquen.",
  ],
  "Puxe a barra até a parte alta do peito.": [
    "Pull the bar down to your upper chest.",
    "Tira de la barra hacia la parte alta del pecho.",
  ],
  "Leve o triângulo em direção ao peito, cotovelos para baixo.": [
    "Pull the V-handle toward your chest with your elbows pointing down.",
    "Lleva el agarre en V hacia el pecho con los codos hacia abajo.",
  ],
  "Pegada supinada na largura dos ombros.": [
    "Use a shoulder-width underhand grip.",
    "Usa un agarre supino a la anchura de los hombros.",
  ],
  "Puxe o cotovelo em direção ao quadril.": [
    "Pull your elbow toward your hip.",
    "Lleva el codo hacia la cadera.",
  ],
  "Tronco ereto; puxe o cabo até o abdome.": [
    "Keep your torso upright and pull the cable handle toward your abdomen.",
    "Mantén el tronco erguido y tira del agarre hacia el abdomen.",
  ],
  "Cotovelos abertos; puxe até a parte baixa do peito.": [
    "Keep your elbows out and pull toward your lower chest.",
    "Mantén los codos abiertos y tira hacia la parte baja del pecho.",
  ],
  "Braços quase estendidos; leve a barra até as coxas.": [
    "Keep your arms nearly straight and bring the bar down to your thighs.",
    "Con los brazos casi extendidos, lleva la barra hacia los muslos.",
  ],
  "Suba até o queixo passar a barra e desça por completo.": [
    "Pull up until your chin clears the bar, then lower all the way.",
    "Sube hasta que la barbilla supere la barra y baja por completo.",
  ],
  "Pegada supinada; suba sem balançar o corpo.": [
    "Use an underhand grip and pull up without swinging.",
    "Usa un agarre supino y sube sin balancear el cuerpo.",
  ],
  "Corpo alinhado sob a barra; leve o peito até ela.": [
    "Keep your body aligned under the bar and pull your chest toward it.",
    "Mantén el cuerpo alineado debajo de la barra y acerca el pecho a ella.",
  ],
  "A barra volta ao chão a cada repetição.": [
    "Return the bar to the floor after each rep.",
    "Vuelve a apoyar la barra en el suelo en cada repetición.",
  ],
  "Pegada supinada; puxe até a parte baixa do abdome.": [
    "Use an underhand grip and pull toward your lower abdomen.",
    "Con agarre supino, tira hacia la parte baja del abdomen.",
  ],
  "Tronco inclinado e estável; puxe até a cintura.": [
    "Keep your torso inclined and steady, and pull toward your waist.",
    "Mantén el tronco inclinado y estable, y tira hacia la cintura.",
  ],
  "Peito apoiado no banco inclinado; puxe os halteres.": [
    "Support your chest on the incline bench and row the dumbbells.",
    "Apoya el pecho en el banco inclinado y rema con las mancuernas.",
  ],
  "Incline o tronco e puxe os dois halteres juntos.": [
    "Lean forward and row both dumbbells at the same time.",
    "Inclina el tronco y tira de las dos mancuernas a la vez.",
  ],
  "Prenda o elástico à frente e puxe até o abdome.": [
    "Anchor the band in front of you and pull it toward your abdomen.",
    "Ancla la banda delante de ti y tira hacia el abdomen.",
  ],
  "Prenda o elástico no alto e puxe em direção ao peito.": [
    "Anchor the band overhead and pull it toward your chest.",
    "Ancla la banda arriba y tira hacia el pecho.",
  ],
  "Puxe a corda em direção ao rosto, abrindo as mãos.": [
    "Pull the rope toward your face, moving your hands apart.",
    "Tira de la cuerda hacia el rostro mientras separas las manos.",
  ],
  "Puxe o elástico em direção ao rosto com cotovelos altos.": [
    "Pull the band toward your face with your elbows high.",
    "Tira de la banda hacia el rostro con los codos elevados.",
  ],
  "Afaste as mãos até o elástico encostar no peito.": [
    "Move your hands apart until the band touches your chest.",
    "Separa las manos hasta que la banda toque el pecho.",
  ],
  "Encaixe a ponta da barra e puxe com o peito aberto.": [
    "Secure one end of the bar and pull while keeping your chest up.",
    "Fija un extremo de la barra y tira manteniendo el pecho elevado.",
  ],
  "Leve o halter atrás da cabeça só até onde o ombro tolerar.": [
    "Move the dumbbell behind your head only as far as your shoulders can comfortably tolerate.",
    "Lleva la mancuerna detrás de la cabeza solo hasta donde te resulte cómodo para los hombros.",
  ],
  "Barra apoiada acima dos joelhos; estenda o quadril.": [
    "Start with the bar supported above your knees, then extend your hips.",
    "Parte con la barra apoyada por encima de las rodillas y extiende las caderas.",
  ],
  "Suba os ombros em direção às orelhas sem girar.": [
    "Raise your shoulders toward your ears without rolling them.",
    "Eleva los hombros hacia las orejas sin girarlos.",
  ],
  "Suba os ombros e segure por um instante.": [
    "Raise your shoulders and pause briefly.",
    "Eleva los hombros y mantén la posición un instante.",
  ],
  "Empurre a barra acima da cabeça e aproxime-a do rosto.": [
    "Press the bar overhead, keeping it close to your face as it passes.",
    "Empuja la barra por encima de la cabeza, manteniéndola cerca del rostro al pasar.",
  ],
  "Sentado, empurre os halteres acima da cabeça.": [
    "While seated, press the dumbbells overhead.",
    "En posición sentada, empuja las mancuernas por encima de la cabeza.",
  ],
  "Glúteos contraídos; empurre sem inclinar o tronco.": [
    "Squeeze your glutes and press without leaning your torso.",
    "Contrae los glúteos y empuja sin inclinar el tronco.",
  ],
  "Gire as palmas enquanto sobe os halteres.": [
    "Rotate your palms as you press the dumbbells up.",
    "Gira las palmas mientras subes las mancuernas.",
  ],
  "Banco sob a barra; desça até a altura do queixo.": [
    "Position the bench under the bar and lower the bar to chin height.",
    "Coloca el banco debajo de la barra y bájala hasta la altura de la barbilla.",
  ],
  "Empurre a ponta da barra à frente e para cima.": [
    "Press the end of the bar forward and up.",
    "Empuja el extremo de la barra hacia delante y hacia arriba.",
  ],
  "Pise no elástico e empurre acima da cabeça.": [
    "Stand on the band and press overhead.",
    "Pisa la banda y empuja por encima de la cabeza.",
  ],
  "Quadril alto; desça a cabeça entre as mãos.": [
    "Keep your hips high and lower your head between your hands.",
    "Mantén las caderas elevadas y baja la cabeza entre las manos.",
  ],
  "Eleve o braço lateralmente até a altura do ombro.": [
    "Raise your arm out to the side to shoulder height.",
    "Eleva el brazo hacia un lado hasta la altura del hombro.",
  ],
  "Pise no elástico e eleve os braços lateralmente.": [
    "Stand on the band and raise your arms out to the sides.",
    "Pisa la banda y eleva los brazos hacia los lados.",
  ],
  "Eleve à frente até a altura dos ombros.": [
    "Raise the weights in front of you to shoulder height.",
    "Eleva el peso por delante hasta la altura de los hombros.",
  ],
  "Segure a anilha com as duas mãos e eleve à frente.": [
    "Hold the plate with both hands and raise it in front of you.",
    "Sujeta el disco con ambas manos y elévalo por delante.",
  ],
  "Tronco inclinado; abra os braços até a linha dos ombros.": [
    "Lean forward and open your arms until they are in line with your shoulders.",
    "Inclina el tronco y abre los brazos hasta alinearlos con los hombros.",
  ],
  "Cruze os cabos e abra os braços para trás.": [
    "Cross the cables and open your arms backward.",
    "Cruza los cables y abre los brazos hacia atrás.",
  ],
  "Suba a barra até a altura do peito, sem dor no ombro.": [
    "Lift the bar to chest height without shoulder pain.",
    "Sube la barra hasta la altura del pecho sin dolor en el hombro.",
  ],
  "Suba a barra sem balançar o tronco.": [
    "Curl the bar up without swinging your torso.",
    "Sube la barra sin balancear el tronco.",
  ],
  "Palmas voltadas uma para a outra durante todo o movimento.": [
    "Keep your palms facing each other throughout the movement.",
    "Mantén las palmas enfrentadas durante todo el movimiento.",
  ],
  "Encoste as costas no banco e deixe os braços estendidos.": [
    "Rest your back against the bench and start with your arms straight.",
    "Apoya la espalda en el banco y empieza con los brazos extendidos.",
  ],
  "Cotovelo apoiado na parte interna da coxa.": [
    "Rest your elbow against the inside of your thigh.",
    "Apoya el codo en la parte interna del muslo.",
  ],
  "Braço apoiado no encosto do banco; não estenda por completo com tranco.": [
    "Support your arm on the bench pad and avoid jerking it into full extension.",
    "Apoya el brazo en el banco y evita extenderlo por completo de golpe.",
  ],
  "Cotovelos fixos ao lado do corpo.": [
    "Keep your elbows still at your sides.",
    "Mantén los codos fijos a los lados del cuerpo.",
  ],
  "Pise no elástico e flexione os cotovelos.": [
    "Stand on the band and bend your elbows.",
    "Pisa la banda y flexiona los codos.",
  ],
  "Pegada nas curvas da barra; suba sem mover os cotovelos.": [
    "Grip the angled sections of the bar and curl it up without moving your elbows.",
    "Sujeta la barra por las curvas y súbela sin mover los codos.",
  ],
  "Pegada pronada; trabalhe antebraços e bíceps.": [
    "Use an overhand grip to work your forearms and biceps.",
    "Usa un agarre prono para trabajar los antebrazos y los bíceps.",
  ],
  "Estenda os cotovelos até o fim e volte devagar.": [
    "Fully straighten your elbows and return slowly.",
    "Extiende por completo los codos y vuelve despacio.",
  ],
  "Abra a corda no fim do movimento.": [
    "Spread the ends of the rope at the end of the movement.",
    "Separa los extremos de la cuerda al final del movimiento.",
  ],
  "Cotovelos apontados para frente; estenda acima da cabeça.": [
    "Point your elbows forward and extend your arms overhead.",
    "Orienta los codos hacia delante y extiende los brazos por encima de la cabeza.",
  ],
  "Segure o halter com as duas mãos atrás da cabeça.": [
    "Hold the dumbbell behind your head with both hands.",
    "Sujeta la mancuerna detrás de la cabeza con ambas manos.",
  ],
  "Desça a barra em direção à testa só com os antebraços.": [
    "Lower the bar toward your forehead, moving only your forearms.",
    "Baja la barra hacia la frente moviendo solo los antebrazos.",
  ],
  "Desça os halteres ao lado da cabeça.": [
    "Lower the dumbbells beside your head.",
    "Baja las mancuernas a los lados de la cabeza.",
  ],
  "Tronco inclinado; estenda o cotovelo para trás.": [
    "Lean forward and straighten your arm behind you.",
    "Inclina el tronco y extiende el brazo hacia atrás.",
  ],
  "Mãos no banco; desça só até onde o ombro tolerar.": [
    "Place your hands on the bench and lower only as far as your shoulders can comfortably tolerate.",
    "Apoya las manos en el banco y baja solo hasta donde te resulte cómodo para los hombros.",
  ],
  "Prenda o elástico no alto e estenda os cotovelos.": [
    "Anchor the band overhead and straighten your elbows.",
    "Ancla la banda arriba y extiende los codos.",
  ],
  "Mãos na largura dos ombros e cotovelos próximos.": [
    "Keep your hands shoulder-width apart and your elbows tucked in.",
    "Coloca las manos a la anchura de los hombros y mantén los codos cerca del cuerpo.",
  ],
  "Comece leve e mova a cabeça devagar, sem trancos.": [
    "Start light and move your head slowly, without jerking.",
    "Empieza ligero y mueve la cabeza despacio, sin tirones.",
  ],
  "Apoie bem o antebraço e controle a volta.": [
    "Rest your forearm firmly and control the way back.",
    "Apoya bien el antebrazo y controla la vuelta.",
  ],
  "Mantenha o quadril estável e contraia o glúteo no fim.": [
    "Keep your hips steady and squeeze your glutes at the end.",
    "Mantén la cadera estable y contrae el glúteo al final.",
  ],
  "Palmas para baixo; suba só os punhos.": [
    "Palms down; lift only your wrists.",
    "Palmas hacia abajo; sube solo las muñecas.",
  ],
  "Braços estendidos e ombros ativos; segure firme.": [
    "Arms straight and shoulders engaged; hold on tight.",
    "Brazos extendidos y hombros activos; sujeta firme.",
  ],
  "Ajuste o apoio na cabeça e mova só o pescoço.": [
    "Adjust the head pad and move only your neck.",
    "Ajusta el apoyo en la cabeza y mueve solo el cuello.",
  ],
  "Tronco inclinado à frente; estenda o pescoço até alinhar com o tronco.": [
    "Lean your torso forward; extend your neck until it lines up with your torso.",
    "Inclina el tronco hacia delante; extiende el cuello hasta alinearlo con el tronco.",
  ],
  "Deitado de costas, anilha na testa sobre uma toalha; leve o queixo ao peito.":
    [
      "Lie on your back with a plate on your forehead over a towel; bring your chin to your chest.",
      "Boca arriba, con un disco en la frente sobre una toalla; lleva la barbilla al pecho.",
    ],
  "Deitado de bruços, anilha na nuca sobre uma toalha; suba a cabeça até alinhar.":
    [
      "Lie face down with a plate on the back of your head over a towel; lift your head until it lines up.",
      "Boca abajo, con un disco en la nuca sobre una toalla; sube la cabeza hasta alinearla.",
    ],
  "Elástico na altura da cabeça; segure a cabeça parada contra a tensão.": [
    "Band at head height; hold your head still against the tension.",
    "Banda a la altura de la cabeza; mantén la cabeza quieta contra la tensión.",
  ],
  "Elástico acima dos joelhos; afaste os joelhos sem girar o quadril.": [
    "Band above your knees; push your knees apart without rotating your hips.",
    "Banda por encima de las rodillas; separa las rodillas sin girar la cadera.",
  ],
  "Antebraços apoiados; mova apenas os punhos.": [
    "Support your forearms and move only your wrists.",
    "Apoya los antebrazos y mueve solo las muñecas.",
  ],
  "Barra apoiada à frente dos ombros e cotovelos altos.": [
    "Rest the bar on the front of your shoulders and keep your elbows high.",
    "Apoya la barra en la parte delantera de los hombros y mantén los codos elevados.",
  ],
  "Segure o halter junto ao peito.": [
    "Hold the dumbbell close to your chest.",
    "Sujeta la mancuerna cerca del pecho.",
  ],
  "Desça até tocar o banco sem relaxar.": [
    "Lower until you touch the bench without losing tension.",
    "Baja hasta tocar el banco sin perder la tensión.",
  ],
  "Braços à frente para equilibrar.": [
    "Hold your arms out in front for balance.",
    "Lleva los brazos hacia delante para mantener el equilibrio.",
  ],
  "Halteres ao lado do corpo e tronco firme.": [
    "Hold the dumbbells at your sides and keep your torso steady.",
    "Sujeta las mancuernas a los lados y mantén el tronco firme.",
  ],
  "Pise no elástico e segure-o na altura dos ombros.": [
    "Stand on the band and hold it at shoulder height.",
    "Pisa la banda y sujétala a la altura de los hombros.",
  ],
  "Pé de trás apoiado no banco; desça na vertical.": [
    "Rest your back foot on the bench and lower straight down.",
    "Apoya el pie trasero en el banco y baja en vertical.",
  ],
  "Halteres ao lado do corpo e passos estáveis.": [
    "Hold the dumbbells at your sides and keep your steps steady.",
    "Sujeta las mancuernas a los lados y mantén una pisada estable.",
  ],
  "Passos longos e joelho de trás perto do chão.": [
    "Take long steps and bring your rear knee close to the floor.",
    "Da pasos largos y acerca la rodilla trasera al suelo.",
  ],
  "Dê um passo para trás e desça com controle.": [
    "Step back and lower under control.",
    "Da un paso hacia atrás y baja con control.",
  ],
  "Suba empurrando com a perna de cima.": [
    "Step up by pushing through the leg on the bench.",
    "Sube empujando con la pierna que está sobre el banco.",
  ],
  "Passo estável sob a barra; desça na vertical.": [
    "Take a stable split stance under the bar and lower straight down.",
    "Coloca un pie delante del otro bajo la barra y baja en vertical.",
  ],
  "Pés à frente do corpo e costas na barra.": [
    "Place your feet in front of your body with your back against the bar.",
    "Coloca los pies por delante del cuerpo y la espalda contra la barra.",
  ],
  "Pés juntos no centro da plataforma.": [
    "Place your feet close together in the center of the platform.",
    "Coloca los pies juntos en el centro de la plataforma.",
  ],
  "Uma perna por vez, sem tirar o quadril do banco.": [
    "Use one leg at a time without lifting your hips off the seat.",
    "Usa una pierna a la vez sin despegar las caderas del asiento.",
  ],
  "Uma perna por vez; segure no alto.": [
    "Use one leg at a time and pause at the top.",
    "Usa una pierna a la vez y mantén la posición arriba.",
  ],
  "Segure um apoio e leve os joelhos à frente com controle.": [
    "Hold a support and bring your knees forward under control.",
    "Sujétate a un apoyo y lleva las rodillas hacia delante con control.",
  ],
  "Joelhos a 90 graus e costas na parede.": [
    "Keep your knees at 90 degrees and your back against the wall.",
    "Mantén las rodillas a 90 grados y la espalda contra la pared.",
  ],
  "Halteres sobre os joelhos; suba os calcanhares.": [
    "Rest the dumbbells on your knees and raise your heels.",
    "Apoya las mancuernas sobre las rodillas y eleva los talones.",
  ],
  "Segure um apoio e suba em uma perna.": [
    "Hold a support and raise your heel on one leg.",
    "Sujétate a un apoyo y eleva el talón con una sola pierna.",
  ],
  "Ponta dos pés na borda; não trave os joelhos.": [
    "Place the balls of your feet on the edge and don't lock your knees.",
    "Apoya la parte delantera de los pies en el borde y no bloquees las rodillas.",
  ],
  "Suba e desça por toda a amplitude.": [
    "Raise and lower through the full range of motion.",
    "Sube y baja a lo largo de todo el recorrido.",
  ],
  "Halteres ao lado do corpo; pausa no topo.": [
    "Hold the dumbbells at your sides and pause at the top.",
    "Sujeta las mancuernas a los lados y haz una pausa arriba.",
  ],
  "Joelhos levemente flexionados; barra rente às coxas.": [
    "Keep your knees slightly bent and the bar close to your thighs.",
    "Mantén las rodillas ligeramente flexionadas y la barra cerca de los muslos.",
  ],
  "Pés afastados e pontas para fora; mãos por dentro das pernas.": [
    "Take a wide stance with toes turned out and hands inside your legs.",
    "Separa los pies, orienta las puntas hacia fuera y coloca las manos entre las piernas.",
  ],
  "Halteres ao lado dos pés; empurre o chão.": [
    "Start with the dumbbells beside your feet and push through the floor.",
    "Empieza con las mancuernas al lado de los pies y empuja el suelo.",
  ],
  "Uma perna apoiada; leve o halter em direção ao chão.": [
    "Balance on one leg and lower the dumbbell toward the floor.",
    "Apóyate en una pierna y baja la mancuerna hacia el suelo.",
  ],
  "Barra rente às coxas e coluna neutra.": [
    "Keep the bar close to your thighs and your spine neutral.",
    "Mantén la barra cerca de los muslos y la columna neutra.",
  ],
  "Barra nas costas; incline o tronco à frente.": [
    "Place the bar across your back and lean your torso forward.",
    "Apoya la barra en la espalda e inclina el tronco hacia delante.",
  ],
  "Costas no banco; estenda o quadril até alinhar com o tronco.": [
    "Support your back on the bench and extend your hips until they line up with your torso.",
    "Apoya la espalda en el banco y extiende las caderas hasta alinearlas con el tronco.",
  ],
  "Halter sobre o quadril; pausa no alto.": [
    "Rest the dumbbell across your hips and pause at the top.",
    "Apoya la mancuerna sobre las caderas y haz una pausa arriba.",
  ],
  "Barra sobre o quadril com proteção.": [
    "Rest the bar on your hips with a protective pad.",
    "Apoya la barra sobre las caderas con una almohadilla protectora.",
  ],
  "Uma perna estendida; suba o quadril com a outra.": [
    "Keep one leg extended and lift your hips with the other.",
    "Mantén una pierna extendida y eleva las caderas con la otra.",
  ],
  "Elástico acima dos joelhos; afaste-os no alto.": [
    "Place the band above your knees and press them apart at the top.",
    "Coloca la banda por encima de las rodillas y sepáralas arriba.",
  ],
  "De costas para a polia, estenda o quadril à frente.": [
    "Face away from the pulley and extend your hips forward.",
    "Colócate de espaldas a la polea y extiende las caderas hacia delante.",
  ],
  "Leve a perna para trás sem arquear a lombar.": [
    "Move your leg back without arching your lower back.",
    "Lleva la pierna hacia atrás sin arquear la zona lumbar.",
  ],
  "Apoio em quatro; leve a perna para trás.": [
    "Start on all fours and move your leg back.",
    "Colócate en cuadrupedia y lleva la pierna hacia atrás.",
  ],
  "Uma perna por vez com controle na volta.": [
    "Use one leg at a time and control the return.",
    "Usa una pierna a la vez y controla el regreso.",
  ],
  "Deitado de bruços, halter entre os pés.": [
    "Lie face down with the dumbbell between your feet.",
    "Túmbate boca abajo con la mancuerna entre los pies.",
  ],
  "Joelhos apoiados e pés presos; desça devagar.": [
    "Keep your knees supported and feet secured, then lower slowly.",
    "Con las rodillas apoyadas y los pies sujetos, baja despacio.",
  ],
  "Suba até alinhar o tronco às pernas, sem hiperestender.": [
    "Rise until your torso lines up with your legs, without overextending.",
    "Sube hasta alinear el tronco con las piernas, sin hiperextenderte.",
  ],
  "Movimento vem do quadril; braços só guiam o halter.": [
    "Drive the movement from your hips and use your arms only to guide the dumbbell.",
    "Impulsa el movimiento con las caderas y usa los brazos solo para guiar la mancuerna.",
  ],
  "Joelhos semiflexionados; passos laterais curtos.": [
    "Keep your knees slightly bent and take short side steps.",
    "Mantén las rodillas semiflexionadas y da pasos laterales cortos.",
  ],
  "De lado, abra o joelho de cima sem girar o quadril.": [
    "Lie on your side and lift your top knee without rotating your hips.",
    "De lado, eleva la rodilla de arriba sin girar las caderas.",
  ],
  "Leve a perna para o lado com o tronco estável.": [
    "Move your leg out to the side while keeping your torso steady.",
    "Lleva la pierna hacia un lado y mantén el tronco estable.",
  ],
  "Cotovelos sob os ombros e corpo alinhado.": [
    "Keep your elbows under your shoulders and your body aligned.",
    "Coloca los codos debajo de los hombros y mantén el cuerpo alineado.",
  ],
  "Quadril alto e alinhado aos ombros.": [
    "Keep your hips lifted and in line with your shoulders.",
    "Mantén las caderas elevadas y alineadas con los hombros.",
  ],
  "Lombar no chão enquanto estende braço e perna opostos.": [
    "Keep your lower back on the floor as you extend the opposite arm and leg.",
    "Mantén la zona lumbar en el suelo al extender el brazo y la pierna opuestos.",
  ],
  "Estenda braço e perna opostos sem girar o quadril.": [
    "Extend the opposite arm and leg without rotating your hips.",
    "Extiende el brazo y la pierna opuestos sin girar las caderas.",
  ],
  "Suba as escápulas do chão sem puxar o pescoço.": [
    "Lift your shoulder blades off the floor without pulling on your neck.",
    "Despega las escápulas del suelo sin tirar del cuello.",
  ],
  "Leve os joelhos ao peito tirando o quadril do chão.": [
    "Bring your knees toward your chest, lifting your hips off the floor.",
    "Lleva las rodillas hacia el pecho y despega las caderas del suelo.",
  ],
  "Pendure-se e suba os joelhos sem balançar.": [
    "Hang from the bar and raise your knees without swinging.",
    "Cuélgate de la barra y eleva las rodillas sin balancearte.",
  ],
  "Ajoelhado, flexione o tronco levando os cotovelos às coxas.": [
    "Kneel and curl your torso, bringing your elbows toward your thighs.",
    "De rodillas, flexiona el tronco y acerca los codos a los muslos.",
  ],
  "Resista à rotação enquanto estende os braços.": [
    "Resist rotation as you extend your arms.",
    "Resiste la rotación mientras extiendes los brazos.",
  ],
  "Elástico ao lado; estenda os braços sem girar.": [
    "Position the band to your side and extend your arms without rotating.",
    "Coloca la banda a un lado y extiende los brazos sin girar.",
  ],
  "Gire o tronco com os pés apoiados.": [
    "Rotate your torso with your feet planted.",
    "Gira el tronco con los pies apoyados.",
  ],
  "Halteres pesados ao lado do corpo; ande com postura ereta.": [
    "Hold heavy dumbbells at your sides and walk upright.",
    "Sujeta mancuernas pesadas a los lados y camina con una postura erguida.",
  ],
  "Um halter só; não incline o tronco.": [
    "Hold one dumbbell and don't lean your torso.",
    "Sujeta una sola mancuerna y no inclines el tronco.",
  ],
  "Role a barra à frente sem afundar a lombar.": [
    "Roll the bar forward without letting your lower back sag.",
    "Rueda la barra hacia delante sin dejar que se hunda la zona lumbar.",
  ],
  "Posição de prancha alternando os joelhos ao peito.": [
    "From a plank, alternate bringing your knees toward your chest.",
    "Desde la plancha, alterna las rodillas hacia el pecho.",
  ],
  "Lombar no chão com braços e pernas estendidos.": [
    "Keep your lower back on the floor with your arms and legs extended.",
    "Mantén la zona lumbar en el suelo con los brazos y las piernas extendidos.",
  ],
  // Mobility library
  "Ajoelhe com um pé à frente e contraia o glúteo da perna de trás.": [
    "Kneel with one foot forward and squeeze the glute of the back leg.",
    "Arrodíllate con un pie adelante y contrae el glúteo de la pierna de atrás.",
  ],
  "Leve o quadril à frente sem arquear a lombar.": [
    "Move your hips forward without arching your lower back.",
    "Lleva la cadera hacia delante sin arquear la zona lumbar.",
  ],
  "Apoie o calcanhar num degrau baixo com o joelho quase estendido.": [
    "Rest your heel on a low step with the knee almost straight.",
    "Apoya el talón en un escalón bajo con la rodilla casi estirada.",
  ],
  "Incline o tronco à frente com a coluna reta.": [
    "Lean your torso forward with a straight spine.",
    "Inclina el tronco hacia delante con la espalda recta.",
  ],
  "Apoie as mãos na parede com uma perna estendida atrás.": [
    "Put your hands on the wall with one leg straight behind you.",
    "Apoya las manos en la pared con una pierna estirada atrás.",
  ],
  "Mantenha o calcanhar no chão e leve o joelho da frente à parede.": [
    "Keep the heel down and move the front knee toward the wall.",
    "Mantén el talón en el suelo y lleva la rodilla de delante hacia la pared.",
  ],
  "Deitado, cruze o tornozelo sobre o joelho oposto.": [
    "Lying down, cross your ankle over the opposite knee.",
    "Tumbado, cruza el tobillo sobre la rodilla contraria.",
  ],
  "Puxe a coxa de baixo em direção ao peito.": [
    "Pull the bottom thigh toward your chest.",
    "Lleva el muslo de abajo hacia el pecho.",
  ],
  "Desça no agachamento mais fundo que conseguir com os calcanhares no chão.": [
    "Sink into the deepest squat you can with your heels down.",
    "Baja a la sentadilla más profunda que puedas con los talones en el suelo.",
  ],
  "Use os cotovelos para abrir os joelhos e respire devagar.": [
    "Use your elbows to push the knees out and breathe slowly.",
    "Usa los codos para abrir las rodillas y respira despacio.",
  ],
  "Em pé, segure o tornozelo atrás do corpo.": [
    "Standing, hold your ankle behind your body.",
    "De pie, sujeta el tobillo detrás del cuerpo.",
  ],
  "Joelhos juntos e quadril levemente à frente.": [
    "Knees together and hips slightly forward.",
    "Rodillas juntas y cadera ligeramente adelante.",
  ],
  "Apoie o antebraço no batente com o cotovelo na altura do ombro.": [
    "Place your forearm on the door frame with the elbow at shoulder height.",
    "Apoya el antebrazo en el marco con el codo a la altura del hombro.",
  ],
  "Gire o tronco para o lado oposto até sentir o peito.": [
    "Turn your torso away until you feel it in your chest.",
    "Gira el tronco hacia el lado contrario hasta sentir el pecho.",
  ],
  "Segure um apoio na altura do quadril e leve o quadril para trás.": [
    "Hold a support at hip height and push your hips back.",
    "Sujeta un apoyo a la altura de la cadera y lleva la cadera hacia atrás.",
  ],
  "Deixe o braço estendido e a costela descer.": [
    "Keep the arm straight and let your ribs drop.",
    "Deja el brazo estirado y las costillas bajar.",
  ],
  "Cruze o braço à frente do peito e puxe com a outra mão.": [
    "Bring your arm across your chest and pull with the other hand.",
    "Cruza el brazo delante del pecho y tira con la otra mano.",
  ],
  "Leve a mão às costas por cima do ombro.": [
    "Reach your hand down your back over the shoulder.",
    "Lleva la mano a la espalda por encima del hombro.",
  ],
  "Empurre o cotovelo para baixo com a outra mão.": [
    "Push the elbow down with the other hand.",
    "Empuja el codo hacia abajo con la otra mano.",
  ],
  "Deitado de lado, joelhos dobrados e braços à frente.": [
    "Lie on your side, knees bent and arms in front.",
    "Tumbado de lado, rodillas flexionadas y brazos delante.",
  ],
  "Abra o braço de cima até o outro lado, acompanhando com o olhar.": [
    "Open the top arm to the other side, following it with your eyes.",
    "Abre el brazo de arriba hacia el otro lado, siguiéndolo con la mirada.",
  ],
  "Em quatro apoios, alterne arredondar e estender a coluna devagar.": [
    "On all fours, slowly alternate rounding and arching your spine.",
    "En cuatro apoyos, alterna redondear y extender la columna despacio.",
  ],
  "Sente nos calcanhares e leve os braços à frente no chão.": [
    "Sit back on your heels and reach your arms forward on the floor.",
    "Siéntate sobre los talones y lleva los brazos adelante en el suelo.",
  ],
  "Solte o peso e respire fundo.": [
    "Let your weight sink and breathe deeply.",
    "Suelta el peso y respira hondo.",
  ],
};

export function exerciseStep(locale: Locale, source: string): string {
  if (locale === "pt-BR" || !Object.hasOwn(steps, source)) return source;
  return steps[source]?.[locale === "en" ? 0 : 1] ?? source;
}
