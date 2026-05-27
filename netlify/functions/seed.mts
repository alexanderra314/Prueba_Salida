import type { Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { exams, questions, settings } from "../../db/schema.js";
import { sql } from "drizzle-orm";

const SEED_QUESTIONS = [
  { question: "Quien propuso el Test de Turing en la decada de 1950?", options: ["John McCarthy", "Alan Turing", "Marvin Minsky", "Seymour Papert"], answer: "Alan Turing" },
  { question: "Que evento de 1956 marco el inicio formal de la IA como disciplina?", options: ["Creacion de Deep Blue", "Conferencia de Dartmouth", "Invencion de PageRank", "Desarrollo de Siri"], answer: "Conferencia de Dartmouth" },
  { question: "Que caracteriza a la IA debil?", options: ["Busca igualar la inteligencia humana", "Se centra en tareas especificas", "Aprende de manera autonoma", "No requiere intervencion humana"], answer: "Se centra en tareas especificas" },
  { question: "Que area permite a las maquinas entender y generar lenguaje humano?", options: ["Vision por computadora", "Robotica", "Procesamiento de lenguaje natural", "Redes neuronales"], answer: "Procesamiento de lenguaje natural" },
  { question: "Cual es una aplicacion tipica de vision por computadora?", options: ["Traduccion automatica", "Diagnostico medico por imagenes", "Chatbots", "Sistemas expertos"], answer: "Diagnostico medico por imagenes" },
  { question: "Que campo integra IA para tareas fisicas de manera autonoma?", options: ["Robotica", "Machine Learning", "Redes neuronales", "Big Data"], answer: "Robotica" },
  { question: "Que tecnica clasica describe la forma de objetos con gradientes?", options: ["SIFT", "HOG", "GAN", "CNN"], answer: "HOG" },
  { question: "Que capa de una CNN reduce dimensionalidad y ayuda a evitar sobreajuste?", options: ["Convolucional", "Pooling", "Fully Connected", "ReLU"], answer: "Pooling" },
  { question: "Que dataset contiene mas de 3 millones de imagenes faciales de 9000 individuos?", options: ["LFW", "CASIA-WebFace", "VGGFace2", "MS-Celeb-1M"], answer: "VGGFace2" },
  { question: "Que problema afecta el reconocimiento cuando un objeto esta parcialmente oculto?", options: ["Escala", "Oclusion", "Rotacion", "Ruido"], answer: "Oclusion" },
  { question: "Cual es el primer paso en la implementacion de IA?", options: ["Entrenamiento del modelo", "Definicion del problema", "Seleccion de algoritmos", "Monitoreo"], answer: "Definicion del problema" },
  { question: "Que aspecto es critico en la recopilacion de datos?", options: ["Cantidad", "Calidad", "Velocidad", "Escalabilidad"], answer: "Calidad" },
  { question: "Que se debe considerar al seleccionar herramientas de IA?", options: ["Facilidad de integracion", "Popularidad", "Precio", "Numero de usuarios"], answer: "Facilidad de integracion" },
  { question: "Que recurso es esencial para entrenar modelos de IA?", options: ["Hardware", "Datos", "Publicidad", "Redes sociales"], answer: "Datos" },
  { question: "Que tecnica se usa para limpiar y normalizar datos?", options: ["Preprocesamiento", "Clustering", "Regresion", "Tokenizacion"], answer: "Preprocesamiento" },
  { question: "Que diferencia a la IA generativa de la tradicional?", options: ["Usa reglas explicitas", "Crea contenido nuevo", "Solo clasifica datos", "No requiere entrenamiento"], answer: "Crea contenido nuevo" },
  { question: "Que arquitectura se usa en imagenes generativas?", options: ["CNN", "GAN", "SVM", "Arboles de decision"], answer: "GAN" },
  { question: "Que modelo se usa para generacion de texto?", options: ["GPT", "ResNet", "AlexNet", "ARIMA"], answer: "GPT" },
  { question: "Que herramienta transforma fotos en arte con estilos famosos?", options: ["Jasper", "DeepArt", "Runway ML", "Stable Diffusion"], answer: "DeepArt" },
  { question: "Que ventaja ofrece IA generativa en branding?", options: ["Mayor costo", "Creatividad rapida y rentable", "Menor personalizacion", "Procesos mas largos"], answer: "Creatividad rapida y rentable" },
  { question: "Que aplicacion medica usa IA para detectar enfermedades en imagenes?", options: ["Chatbots", "Radiologia", "Traduccion automatica", "Robotica industrial"], answer: "Radiologia" },
  { question: "Que sector usa IA para optimizar rutas y flotas?", options: ["Educacion", "Transporte", "Finanzas", "Marketing"], answer: "Transporte" },
  { question: "Que plataforma usa IA para recomendaciones personalizadas?", options: ["Netflix", "Canva", "GitHub", "Zoom"], answer: "Netflix" },
  { question: "Que tipo de datos estan organizados en tablas?", options: ["No estructurados", "Estructurados", "Semanticos", "Aleatorios"], answer: "Estructurados" },
  { question: "Que algoritmo predice valores continuos?", options: ["Regresion", "Clustering", "Arbol de decision", "Naive Bayes"], answer: "Regresion" },
  { question: "Que plataforma ofrece AutoML para IA?", options: ["Google Cloud AI", "Canva", "Midjourney", "GitMind"], answer: "Google Cloud AI" },
  { question: "Que libreria se usa para analisis de datos estructurados?", options: ["Pandas", "NumPy", "Matplotlib", "Seaborn"], answer: "Pandas" },
  { question: "Que estructura maneja NumPy?", options: ["DataFrames", "Arrays", "Series", "Diccionarios"], answer: "Arrays" },
  { question: "Que libreria se usa para visualizaciones estadisticas atractivas?", options: ["Seaborn", "Pandas", "TensorFlow", "PyTorch"], answer: "Seaborn" },
  { question: "Que diferencia la programacion tradicional del ML?", options: ["ML aprende de datos", "ML requiere reglas explicitas", "ML no usa algoritmos", "ML no generaliza"], answer: "ML aprende de datos" },
  { question: "Que tipo de datos requieren NLP o CNN?", options: ["Estructurados", "No estructurados", "Tabulares", "Numericos"], answer: "No estructurados" },
  { question: "Que tecnica usa redes neuronales profundas?", options: ["Deep Learning", "Arboles de decision", "Regresion lineal", "Clustering"], answer: "Deep Learning" },
  { question: "Que caracteriza al aprendizaje supervisado?", options: ["Usa datos sin etiquetas", "Usa datos etiquetados", "No requiere entrenamiento", "Solo detecta anomalias"], answer: "Usa datos etiquetados" },
  { question: "Que algoritmo de clustering agrupa por densidad?", options: ["K-Means", "DBSCAN", "PCA", "ARIMA"], answer: "DBSCAN" },
  { question: "Que algoritmo de refuerzo usa tabla Q?", options: ["SVM", "Q-Learning", "Random Forest", "LSTM"], answer: "Q-Learning" },
  { question: "Que modelo tradicional mide relevancia de palabra en documentos?", options: ["Word2Vec", "TF-IDF", "LSTM", "BERT"], answer: "TF-IDF" },
  { question: "Que analisis busca interpretar el significado del texto?", options: ["Lexico", "Sintactico", "Semantico", "Pragmatico"], answer: "Semantico" },
  { question: "Que rol cumple NLP al identificar nombres, fechas o lugares?", options: ["Intenciones", "Entidades", "Respuestas", "Contextos"], answer: "Entidades" },
  { question: "Que modelo avanzado genera respuestas naturales en chatbots?", options: ["TF-IDF", "GPT", "SIFT", "HOG"], answer: "GPT" },
  { question: "Que recurso se usa cuando el chatbot no entiende la intencion?", options: ["Contexto", "Fallback", "Entidad", "Respuesta"], answer: "Fallback" },
  { question: "Que tecnica permite al chatbot recordar interacciones previas?", options: ["Intenciones", "Contextos", "Respuestas", "Webhooks"], answer: "Contextos" },
  { question: "Que herramienta permite que un chatbot ejecute acciones externas en tiempo real?", options: ["Regex", "Webhooks", "Pooling", "GAN"], answer: "Webhooks" },
  { question: "Que asistente virtual fue lanzado en 2011 como pionero en smartphones?", options: ["Alexa", "Siri", "Google Assistant", "Cortana"], answer: "Siri" },
  { question: "Que asistente se caracteriza por su ecosistema de Skills?", options: ["Google Assistant", "Alexa", "Siri", "Cortana"], answer: "Alexa" },
  { question: "Que componente de NLU identifica parametros como fecha o lugar?", options: ["Intencion", "Entidades", "Contexto", "Respuesta"], answer: "Entidades" },
  { question: "Que asistente de Google evoluciono desde Google Now en 2016?", options: ["Siri", "Alexa", "Google Assistant", "Cortana"], answer: "Google Assistant" },
  { question: "Que asistente se integra principalmente con Apple y HomeKit?", options: ["Siri", "Alexa", "Google Assistant", "Cortana"], answer: "Siri" },
  { question: "Que significa NLU en asistentes virtuales?", options: ["Natural Language Understanding", "Neural Learning Unit", "Numeric Language Utility", "Network Logic Usage"], answer: "Natural Language Understanding" },
  { question: "Que recurso mantiene continuidad en una conversacion de multiples pasos?", options: ["Parametros", "Contexto", "Intencion", "Respuesta"], answer: "Contexto" },
  { question: "Que ventaja ofrece NLU avanzado en asistentes virtuales?", options: ["Respuestas mecanicas", "Interpretacion de frases complejas", "Menor flexibilidad", "Eliminacion del contexto"], answer: "Interpretacion de frases complejas" },
];

export default async (req: Request) => {
  const existingExams = await db.select().from(exams).limit(1);

  if (existingExams.length > 0) {
    return Response.json({ message: "La base de datos ya tiene datos. Seed omitido.", seeded: false });
  }

  const [exam] = await db
    .insert(exams)
    .values({
      title: "Prueba de Salida - Inteligencia Artificial Basico",
      totalQuestions: SEED_QUESTIONS.length,
      passingScore: 70,
    })
    .returning();

  const questionRows = SEED_QUESTIONS.map((q) => ({
    examId: exam.id,
    question: q.question,
    optionA: q.options[0],
    optionB: q.options[1],
    optionC: q.options[2],
    optionD: q.options[3],
    correctAnswer: q.answer,
  }));

  await db.insert(questions).values(questionRows);

  const existingSettings = await db
    .select()
    .from(settings)
    .where(sql`${settings.documentNumber} IS NULL`)
    .limit(1);

  if (existingSettings.length === 0) {
    await db.insert(settings).values({
      documentNumber: null,
      timerEnabled: true,
      timerMinutes: 60,
      examEnabled: true,
      maxAttempts: 1,
    });
  }

  return Response.json({
    message: "Base de datos inicializada correctamente",
    seeded: true,
    examId: exam.id,
    questionsCount: SEED_QUESTIONS.length,
  });
};

export const config: Config = {
  path: "/api/seed",
};
