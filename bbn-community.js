import { initializeApp } from "https://gstatic.com";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification } from "https://gstatic.com";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, addDoc, serverTimestamp, increment, arrayUnion } from "https://gstatic.com";

const firebaseConfig = {
  // Вставь сюда свои ключи из настроек проекта Firebase
  apiKey: "AIzaSyBLNLlvoSC0w2LviGGMWyi6-0ghDotimfc",
  authDomain: "bbneighbor.firebaseapp.com",
  projectId: "bbneighbor"
};

const GOD_UID = "454HHHghsjna67ygu88jhh";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// === 1. СЖАТИЕ ДО 480px В WEBP + КОДИРОВАНИЕ В BASE85 ===
export async function compressAndEncodeBase85(file) {
  const bitmap = await createImageBitmap(file);
  const maxSide = 480;
  let { width, height } = bitmap;

  if (width > maxSide || height > maxSide) {
    if (width > height) {
      height = Math.round((height * maxSide) / width);
      width = maxSide;
    } else {
      width = Math.round((width * maxSide) / height);
      height = maxSide;
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);

  const blob = await new Promise((res) => canvas.toBlob(res, "image/webp", 0.75));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return encodeAscii85(bytes);
}

// Кодировщик Ascii85 (Base85)
function encodeAscii85(bytes) {
  let out = "";
  const pad = (4 - (bytes.length % 4)) % 4;
  const padded = new Uint8Array(bytes.length + pad);
  padded.set(bytes);

  for (let i = 0; i < padded.length; i += 4) {
    let num = ((padded[i] << 24) | (padded[i + 1] << 16) | (padded[i + 2] << 8) | padded[i + 3]) >>> 0;
    if (num === 0 && i + 4 <= bytes.length) {
      out += "z";
    } else {
      let chunk = "";
      for (let j = 0; j < 5; j++) {
        chunk = String.fromCharCode((num % 85) + 33) + chunk;
        num = Math.floor(num / 85);
      }
      out += i + 4 > bytes.length ? chunk.slice(0, 5 - pad) : chunk;
    }
  }
  return out;
}

// Декодер Base85 обратно в URL для тега <img src="...">
export function decodeBase85ToImageUrl(str) {
  const expanded = str.replace(/z/g, "!!!!!");
  const pad = (5 - (expanded.length % 5)) % 5;
  const padded = expanded + "u".repeat(pad);
  const bytes = [];

  for (let i = 0; i < padded.length; i += 5) {
    let num = 0;
    for (let j = 0; j < 5; j++) {
      num = num * 85 + (padded.charCodeAt(i + j) - 33);
    }
    bytes.push((num >>> 24) & 255, (num >>> 16) & 255, (num >>> 8) & 255, num & 255);
  }
  const cleanBytes = new Uint8Array(bytes.slice(0, bytes.length - pad));
  return URL.createObjectURL(new Blob([cleanBytes], { type: "image/webp" }));
}

// === 2. СОЗДАНИЕ И ПОЛНОЕ УДАЛЕНИЕ ПОСТА ===
export async function createPost(text, imageFile = null) {
  const user = auth.currentUser;
  if (!user) throw new Error("Нужно войти в аккаунт");

  const hasImage = Boolean(imageFile);
  const postRef = await addDoc(collection(db, "posts"), {
    authorId: user.uid,
    isGodPost: user.uid === GOD_UID,
    text: text.slice(0, 100),
    hasImage,
    reportsCount: 0,
    reportedBy: [],
    createdAt: serverTimestamp()
  });

  if (hasImage) {
    const base85 = await compressAndEncodeBase85(imageFile);
    await setDoc(doc(db, "post_images", postRef.id), {
      authorId: user.uid,
      base85
    });
  }

  await updateDoc(doc(db, "users", user.uid), {
    postsCount: increment(1),
    imagesCount: increment(hasImage ? 1 : 0),
    lastActionAt: serverTimestamp()
  });
}

// Полный "килл" поста и освобождение слота
export async function deletePostCompletely(postId, authorId, hadImage) {
  await deleteDoc(doc(db, "posts", postId));
  if (hadImage) {
    await deleteDoc(doc(db, "post_images", postId));
  }
  await updateDoc(doc(db, "users", authorId), {
    postsCount: increment(-1),
    imagesCount: increment(hadImage ? -1 : 0)
  });
}

// === 3. ЖАЛОБЫ НА ИГРУ И МОДЕРАЦИЯ ("ХОТЯ... БАН") ===
export async function sendGameBugReport(text) {
  const user = auth.currentUser;
  await addDoc(collection(db, "game_reports"), {
    authorId: user.uid,
    text: text.slice(0, 1000),
    createdAt: serverTimestamp()
  });
}

export async function reportPost(postId) {
  const user = auth.currentUser;
  await updateDoc(doc(db, "posts", postId), {
    reportsCount: increment(1),
    reportedBy: arrayUnion(user.uid)
  });
}

export async function banUserByGod(targetUserId) {
  if (auth.currentUser?.uid !== GOD_UID) return;
  await updateDoc(doc(db, "users", targetUserId), {
    isBanned: true
  });
}
