-- Add judge-linked communication and interactive exercises to the catalog.
-- Reviewed translations/restatements use the existing inline statement types; no judge assets are imported.
begin;
set local lock_timeout='6s';
select pg_catalog.pg_advisory_xact_lock(72483160);
select pg_catalog.pg_advisory_xact_lock(72483161);
lock table public.problem_catalog,public.problem_changes,public.tutorial_catalog,public.tutorial_changes in share row exclusive mode;
lock table public.tutorial_drafts in share mode;
do $publish$
declare
 items jsonb := $communication_items$[
 {
  "body": {
   "source": "Codeforces",
   "ref": "2168/A1",
   "title": "Encode and Decode (Easy Version)",
   "url": "https://codeforces.com/problemset/problem/2168/A1",
   "rating": 900,
   "statement": {
    "id": "statement-cf2168-a1",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "protocol-v1",
    "title": "Кодлох ба тайлах (хялбар хувилбар)",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "$n$ бүхэл тооноос бүрдэх массивыг эхний ажиллуулалтад тэмдэгт мөр болгон кодлоод, хоёр дахь ажиллуулалтад тэр мөрөөс анхны массивыг бүрэн сэргээ. Аль алинд нь нэг програм ашиглана. Програмын санах ой хоёр ажиллуулалтын хооронд хадгалагдахгүй; шүүгч зөвхөн кодлосон мөрийг дамжуулна."
       }
      ]
     },
     {
      "title": "Шүүгчээс ирэх мэдээлэл",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалт: эхний мөр нь `first`, дараагийн мөрд $n$, гурав дахь мөрд $a_1,a_2,\\ldots,a_n$ өгөгдөнө."
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалт: эхний мөр нь `second`, дараагийн мөрд өмнөх ажиллуулалтаас авсан $s$ байна."
       }
      ]
     },
     {
      "title": "Програмын гаргах хариу",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад зайгүй, зөвхөн англи цагаан толгойн жижиг үсгүүдээс бүрдэх $s$ мөрийг хэвлээд дуусга."
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалтад анхны $n$ утгыг, дараа нь $a_1,a_2,\\ldots,a_n$ утгуудыг яг анхны дарааллаар хэвлэнэ."
       }
      ]
     },
     {
      "title": "Хязгаарлалт",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le n\\le 10^4$, $1\\le a_i\\le 26$, $1\\le |s|\\le 10^5$. Хоёр ажиллуулалт тус бүр 2 секунд, 512 МБ-ын хязгаартай."
       }
      ]
     },
     {
      "title": "Хоёр ажиллуулалтын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Доорх жишээнд эхний ажиллуулалтын хэвлэсэн мөрийг шүүгч хоёр дахь ажиллуулалтад өгч, анхны таван тоог сэргээж байна. Жишээний мөрийг заавал гаргах шаардлагагүй."
       },
       {
        "type": "code",
        "language": "Text",
        "text": "[grader phase=1] first\n[grader phase=1] 5\n[grader phase=1] 1 2 3 4 5\n[program phase=1] whileloop\n[grader phase=2] second\n[grader phase=2] whileloop\n[program phase=2] 5\n[program phase=2] 1 2 3 4 5\n"
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "Codeforces Testing Round 20, A1. Энэ нь Erdene Club-ийн хоёр хэлээр бэлтгэсэн техникийн нөхцөл. Бодолтоо Codeforces дээр илгээнэ."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Codeforces дээрх албан ёсны нөхцөл ба илгээлт",
          "url": "https://codeforces.com/problemset/problem/2168/A1"
         },
         {
          "label": "Codeforces",
          "url": "https://codeforces.com/"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Encode and Decode (Easy Version)",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Write one program for both processes. Encode the integer array into a string in the first process, and rebuild the exact array from that string in the fresh second process. The judge relays the string; memory from the first process does not survive."
         }
        ]
       },
       {
        "title": "Messages from the judge",
        "blocks": [
         {
          "type": "p",
          "text": "Encoding input: the token `first` on its own line, then $n$ on the next line, then the $n$ array entries on the third line."
         },
         {
          "type": "p",
          "text": "Decoding input: the token `second` on its own line, followed on the next line by the string $s$ produced by the encoder."
         }
        ]
       },
       {
        "title": "Messages from the program",
        "blocks": [
         {
          "type": "p",
          "text": "In the encoding process, print a single string $s$ made of lowercase English letters without spaces, then exit."
         },
         {
          "type": "p",
          "text": "In the decoding process, print the original length $n$ followed by the original entries $a_1,a_2,\\ldots,a_n$ in their given order."
         }
        ]
       },
       {
        "title": "Limits",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le n\\le 10^4$, $1\\le a_i\\le 26$, and $1\\le |s|\\le 10^5$. Each process separately has 2 seconds and 512 MB."
         }
        ]
       },
       {
        "title": "Example across both runs",
        "blocks": [
         {
          "type": "p",
          "text": "The judge forwards the encoder's string to the decoder, which prints the five original values. Other encodings can produce a different valid string."
         },
         {
          "type": "code",
          "language": "Text",
          "text": "[grader phase=1] first\n[grader phase=1] 5\n[grader phase=1] 1 2 3 4 5\n[program phase=1] whileloop\n[grader phase=2] second\n[grader phase=2] whileloop\n[program phase=2] 5\n[program phase=2] 1 2 3 4 5\n"
         }
        ]
       },
       {
        "title": "Source",
        "blocks": [
         {
          "type": "p",
          "text": "Codeforces Testing Round 20, A1. Erdene Club has independently restated the technical requirements in two languages. Submit on Codeforces."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement and submission on Codeforces",
            "url": "https://codeforces.com/problemset/problem/2168/A1"
           },
           {
            "label": "Codeforces",
            "url": "https://codeforces.com/"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://codeforces.com/problemset/problem/2168/A1",
    "sourceSha256": "558d34504ef164ab1bbc335eb0bdd8415d3bbc721c399b980b474d8c709b3137",
    "sourceHashBasis": "UTF-8 text of indexed Codeforces statement, from the problem heading through the end of the sample note; line labels removed, outer whitespace trimmed, final LF.",
    "rightsBasis": "original-functional-restatement",
    "rightsReference": "https://codeforces.com/blog/entry/967",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "2168/A1",
   "tags": [
    "communication",
    "encoding",
    "constructive algorithms"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07"
  },
  "old": null,
  "aliases": [
   "2168/A1"
  ],
  "stage": "Warm-up",
  "reason": "",
  "reasonEn": "",
  "inLesson": true
 },
 {
  "body": {
   "source": "Codeforces",
   "ref": "2168/A2",
   "title": "Encode and Decode (Hard Version)",
   "url": "https://codeforces.com/problemset/problem/2168/A2",
   "rating": 1200,
   "statement": {
    "id": "statement-cf2168-a2",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "protocol-v1",
    "title": "Кодлох ба тайлах (хүнд хувилбар)",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "$n$ бүхэл тооноос бүрдэх массивыг эхний ажиллуулалтад тэмдэгт мөр болгон кодлоод, хоёр дахь ажиллуулалтад тэр мөрөөс анхны массивыг бүрэн сэргээ. Аль алинд нь нэг програм ашиглана. Програмын санах ой хоёр ажиллуулалтын хооронд хадгалагдахгүй; шүүгч зөвхөн кодлосон мөрийг дамжуулна."
       }
      ]
     },
     {
      "title": "Шүүгчээс ирэх мэдээлэл",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалт: эхний мөр нь `first`, дараагийн мөрд $n$, гурав дахь мөрд $a_1,a_2,\\ldots,a_n$ өгөгдөнө."
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалт: эхний мөр нь `second`, дараагийн мөрд өмнөх ажиллуулалтаас авсан $s$ байна."
       }
      ]
     },
     {
      "title": "Програмын гаргах хариу",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад зайгүй, зөвхөн англи цагаан толгойн жижиг үсгүүдээс бүрдэх $s$ мөрийг хэвлээд дуусга."
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалтад анхны $n$ утгыг, дараа нь $a_1,a_2,\\ldots,a_n$ утгуудыг яг анхны дарааллаар хэвлэнэ."
       }
      ]
     },
     {
      "title": "Хязгаарлалт",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le n\\le 10^4$, $1\\le a_i\\le 10^9$, $1\\le |s|\\le 10^5$. Хоёр ажиллуулалт тус бүр 2 секунд, 512 МБ-ын хязгаартай."
       }
      ]
     },
     {
      "title": "Хоёр ажиллуулалтын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Доорх жишээнд эхний ажиллуулалтын хэвлэсэн мөрийг шүүгч хоёр дахь ажиллуулалтад өгч, анхны таван тоог сэргээж байна. Жишээний мөрийг заавал гаргах шаардлагагүй."
       },
       {
        "type": "code",
        "language": "Text",
        "text": "[grader phase=1] first\n[grader phase=1] 5\n[grader phase=1] 100 200 300 400 500\n[program phase=1] skibidi\n[grader phase=2] second\n[grader phase=2] skibidi\n[program phase=2] 5\n[program phase=2] 100 200 300 400 500\n"
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "Codeforces Testing Round 20, A2. Энэ нь Erdene Club-ийн хоёр хэлээр бэлтгэсэн техникийн нөхцөл. Бодолтоо Codeforces дээр илгээнэ."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Codeforces дээрх албан ёсны нөхцөл ба илгээлт",
          "url": "https://codeforces.com/problemset/problem/2168/A2"
         },
         {
          "label": "Codeforces",
          "url": "https://codeforces.com/"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Encode and Decode (Hard Version)",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Write one program for both processes. Encode the integer array into a string in the first process, and rebuild the exact array from that string in the fresh second process. The judge relays the string; memory from the first process does not survive."
         }
        ]
       },
       {
        "title": "Messages from the judge",
        "blocks": [
         {
          "type": "p",
          "text": "Encoding input: the token `first` on its own line, then $n$ on the next line, then the $n$ array entries on the third line."
         },
         {
          "type": "p",
          "text": "Decoding input: the token `second` on its own line, followed on the next line by the string $s$ produced by the encoder."
         }
        ]
       },
       {
        "title": "Messages from the program",
        "blocks": [
         {
          "type": "p",
          "text": "In the encoding process, print a single string $s$ made of lowercase English letters without spaces, then exit."
         },
         {
          "type": "p",
          "text": "In the decoding process, print the original length $n$ followed by the original entries $a_1,a_2,\\ldots,a_n$ in their given order."
         }
        ]
       },
       {
        "title": "Limits",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le n\\le 10^4$, $1\\le a_i\\le 10^9$, and $1\\le |s|\\le 10^5$. Each process separately has 2 seconds and 512 MB."
         }
        ]
       },
       {
        "title": "Example across both runs",
        "blocks": [
         {
          "type": "p",
          "text": "The judge forwards the encoder's string to the decoder, which prints the five original values. Other encodings can produce a different valid string."
         },
         {
          "type": "code",
          "language": "Text",
          "text": "[grader phase=1] first\n[grader phase=1] 5\n[grader phase=1] 100 200 300 400 500\n[program phase=1] skibidi\n[grader phase=2] second\n[grader phase=2] skibidi\n[program phase=2] 5\n[program phase=2] 100 200 300 400 500\n"
         }
        ]
       },
       {
        "title": "Source",
        "blocks": [
         {
          "type": "p",
          "text": "Codeforces Testing Round 20, A2. Erdene Club has independently restated the technical requirements in two languages. Submit on Codeforces."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement and submission on Codeforces",
            "url": "https://codeforces.com/problemset/problem/2168/A2"
           },
           {
            "label": "Codeforces",
            "url": "https://codeforces.com/"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://codeforces.com/problemset/problem/2168/A2",
    "sourceSha256": "576e34c3240e7bae13899b721c10484d9a8f0d0b1265b8fcfab24953f2bb1651",
    "sourceHashBasis": "UTF-8 text of indexed Codeforces statement, from the problem heading through the end of the sample note; line labels removed, outer whitespace trimmed, final LF.",
    "rightsBasis": "original-functional-restatement",
    "rightsReference": "https://codeforces.com/blog/entry/967",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "2168/A2",
   "tags": [
    "communication",
    "encoding",
    "math",
    "bitmasks"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07"
  },
  "old": null,
  "aliases": [
   "2168/A2"
  ],
  "stage": "Warm-up",
  "reason": "",
  "reasonEn": "",
  "inLesson": true
 },
 {
  "body": {
   "source": "Codeforces",
   "ref": "2168/B",
   "title": "Locate",
   "url": "https://codeforces.com/problemset/problem/2168/B",
   "rating": 1600,
   "statement": {
    "id": "statement-cf2168-b",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "protocol-v1",
    "title": "Байрлалыг ол",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Шүүгч тест бүрт $1$-ээс $n$ хүртэлх тоо нэг нэг удаа орсон $p$ сэлгэмлийг тогтооно. Програм эхний ажиллуулалтад уг сэлгэмлийг бүтнээр нь харж, шүүгчээр дамжуулан ганц бит илгээнэ. Хоёр дахь ажиллуулалтад сэлгэмлийг харахгүй. Зөвхөн $n$, өмнөх бит болон асуултын хариуг ашиглан $n$ тооны байрлалыг ол. Байрлалыг $1$-ээс дугаарлана."
       }
      ]
     },
     {
      "title": "Шүүгчээс ирэх мэдээлэл",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад `first` гэсэн мөрийн дараа тестийн тоо $t$ байна. Тест бүр хоёр мөртэй: эхнийх нь $n$, хоёр дахь нь $p$-ийн $n$ элемент."
       },
       {
        "type": "p",
        "text": "Дараагийн ажиллуулалтад `second` гэсэн мөрийн дараа өмнөхтэй ижил $t$ өгнө. Тест бүрийн эхэнд нэг мөрөнд $n$ ба өмнө илгээсэн бит $x$ ирнэ. Тестүүдийн дараалал өөр байж болно. Тест тус бүрийн сэлгэмэл ба түүнд харгалзах бит өөрчлөгдөхгүй."
       }
      ]
     },
     {
      "title": "Програмын гаргах хариу",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад тест бүрт $x\\in\\{0,1\\}$ утгыг тусдаа мөрөнд хэвлэ."
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалтад `? l r` гэсэн мөр хэвлэж $[l,r]$ завсрын хамгийн их ба хамгийн бага утгын ялгаврыг авна. Дараагийн хүсэлтээс өмнө хариуг унш. $n$ тоо $P$ байрлалд байгааг тогтоовол `! P` хэвлээд дараагийн тест рүү шилж, сүүлийн тест бол дуусга."
       },
       {
        "type": "p",
        "text": "Асуулт бүрийн мөрийг дуусгаад гаралтын буферийг шууд сулла. C++-д `cout.flush()` эсвэл `fflush(stdout)`, Python-д `sys.stdout.flush()` хэрэглэж болно. Хэрэв шүүгчээс $-1$ ирвэл нэн даруй дуусга; хаагдсан урсгалаас дахин унших ёсгүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le t\\le100$, $2\\le n\\le10^4$, бүх тестийн $n$-ийн нийлбэр $10^4$-өөс хэтрэхгүй. Тест бүрт дээд тал нь 30 асуулт тавина; асуултад $1\\le l\\le r\\le n$, эцсийн хариунд $1\\le P\\le n$. Хугацаа 3 секунд, санах ой 256 МБ."
       },
       {
        "type": "p",
        "text": "Шүүгч асуултад тааруулж сэлгэмлийг өөрчлөхгүй. Асуултын тоо хэтэрвэл програмыг үргэлжлүүлэн уншуулахгүйгээр дуусга."
       }
      ]
     },
     {
      "title": "Хоёр ажиллуулалтын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад тестүүдэд харгалзах битүүд $0,0,1$. Хоёр дахь ажиллуулалтад сүүлийн хоёр тестийн байр солигдсон тул $0,1,0$ дарааллаар ирнэ. ! мөр бүр тухайн тестийг дуусгана."
       },
       {
        "type": "code",
        "language": "Text",
        "text": "[grader phase=1] first\n[grader phase=1] 3\n[grader phase=1] 3\n[grader phase=1] 3 2 1\n[grader phase=1] 5\n[grader phase=1] 1 2 3 4 5\n[grader phase=1] 5\n[grader phase=1] 4 2 3 5 1\n[program phase=1] 0\n[program phase=1] 0\n[program phase=1] 1\n[grader phase=2] second\n[grader phase=2] 3\n[grader phase=2] 3 0\n[program phase=2] ? 1 3\n[grader phase=2] 2\n[program phase=2] ? 1 2\n[grader phase=2] 1\n[program phase=2] ? 2 3\n[grader phase=2] 1\n[program phase=2] ! 1\n[grader phase=2] 5 1\n[program phase=2] ? 1 2\n[grader phase=2] 2\n[program phase=2] ! 4\n[grader phase=2] 5 0\n[program phase=2] ? 1 5\n[grader phase=2] 4\n[program phase=2] ? 5 5\n[grader phase=2] 0\n[program phase=2] ! 5\n"
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "Codeforces Testing Round 20, B. Энэ нь Erdene Club-ийн хоёр хэлээр бэлтгэсэн техникийн нөхцөл. Бодолтоо Codeforces дээр илгээнэ."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Codeforces дээрх албан ёсны нөхцөл ба илгээлт",
          "url": "https://codeforces.com/problemset/problem/2168/B"
         },
         {
          "label": "Codeforces",
          "url": "https://codeforces.com/"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Locate",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Each case uses a fixed permutation $p$ of the integers $1$ through $n$. The first copy of your program sees the whole permutation and sends one bit via the judge. The second copy must report the 1-based index of $n$ using the size, the relayed bit, and the permitted range queries. It does not see the permutation."
         }
        ]
       },
       {
        "title": "Messages from the judge",
        "blocks": [
         {
          "type": "p",
          "text": "Run one starts with `first` and the case count $t$ on separate lines. For each case, read $n$ on one line and the $n$ entries of $p$ on the next."
         },
         {
          "type": "p",
          "text": "Run two starts with `second` and the same case count $t$ on separate lines. At the start of a case, read $n$ and the bit $x$ associated with that permutation. The judge may present the cases in a different order, but neither their permutations nor their associated bits change."
         }
        ]
       },
       {
        "title": "Messages from the program",
        "blocks": [
         {
          "type": "p",
          "text": "In run one, print a single line containing $x\\in\\{0,1\\}$ for each case."
         },
         {
          "type": "p",
          "text": "In run two, send `? l r` to request the largest entry minus the smallest entry of $p$ on $[l,r]$. Read the reply before the next request. Send `! P` when you have the index $P$ of $n$. Then process the next case, or exit after the last case."
         },
         {
          "type": "p",
          "text": "End each query with a newline and flush the output buffer, for example with `cout.flush()` or `fflush(stdout)` in C++, or `sys.stdout.flush()` in Python. If the judge sends $-1$, exit immediately rather than reading a closed stream."
         }
        ]
       },
       {
        "title": "Limits",
        "blocks": [
         {
          "type": "p",
          "text": "There are $1\\le t\\le100$ cases, $2\\le n\\le10^4$, and $\\sum n\\le10^4$. Use at most 30 queries per case, with $1\\le l\\le r\\le n$; the reported index must satisfy $1\\le P\\le n$. The time limit is 3 seconds and the memory limit is 256 MB."
         },
         {
          "type": "p",
          "text": "The interaction is non-adaptive: the hidden permutation cannot change in response to a query. Stop rather than continuing to read if the query budget is exceeded."
         }
        ]
       },
       {
        "title": "Example across both runs",
        "blocks": [
         {
          "type": "p",
          "text": "The first run sends bits $0,0,1$. The last two cases swap places in the second run, so those same bits arrive as $0,1,0$. Each ! line ends its current case."
         },
         {
          "type": "code",
          "language": "Text",
          "text": "[grader phase=1] first\n[grader phase=1] 3\n[grader phase=1] 3\n[grader phase=1] 3 2 1\n[grader phase=1] 5\n[grader phase=1] 1 2 3 4 5\n[grader phase=1] 5\n[grader phase=1] 4 2 3 5 1\n[program phase=1] 0\n[program phase=1] 0\n[program phase=1] 1\n[grader phase=2] second\n[grader phase=2] 3\n[grader phase=2] 3 0\n[program phase=2] ? 1 3\n[grader phase=2] 2\n[program phase=2] ? 1 2\n[grader phase=2] 1\n[program phase=2] ? 2 3\n[grader phase=2] 1\n[program phase=2] ! 1\n[grader phase=2] 5 1\n[program phase=2] ? 1 2\n[grader phase=2] 2\n[program phase=2] ! 4\n[grader phase=2] 5 0\n[program phase=2] ? 1 5\n[grader phase=2] 4\n[program phase=2] ? 5 5\n[grader phase=2] 0\n[program phase=2] ! 5\n"
         }
        ]
       },
       {
        "title": "Source",
        "blocks": [
         {
          "type": "p",
          "text": "Codeforces Testing Round 20, B. Erdene Club has independently restated the technical requirements in two languages. Submit on Codeforces."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement and submission on Codeforces",
            "url": "https://codeforces.com/problemset/problem/2168/B"
           },
           {
            "label": "Codeforces",
            "url": "https://codeforces.com/"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://codeforces.com/problemset/problem/2168/B",
    "sourceSha256": "710dcb4c7134cd360109b6f69009c2635824a3d13fec1370a3c560a982d3fc45",
    "sourceHashBasis": "UTF-8 text of indexed Codeforces statement, from the problem heading through the end of the sample note; line labels removed, outer whitespace trimmed, final LF.",
    "rightsBasis": "original-functional-restatement",
    "rightsReference": "https://codeforces.com/blog/entry/967",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "2168/B",
   "tags": [
    "communication",
    "interactive",
    "binary search",
    "constructive algorithms"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07"
  },
  "old": null,
  "aliases": [
   "2168/B"
  ],
  "stage": "Standard",
  "reason": "",
  "reasonEn": "",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI19_transfer",
   "title": "Data Transfer",
   "url": "https://oj.uz/problem/view/IOI19_transfer",
   "rating": 1400,
   "statement": {
    "id": "statement-ioi19-transfer",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Өгөгдөл дамжуулах",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Араз $N$ биттэй дарааллын ард $K$ бит залгаад Бабад илгээнэ. Нийт $N+K$ битээс хамгийн ихдээ нэг нь дамжихдаа эсрэг утгатай болж болно. Алдаа гараагүй эсвэл дурын байрлалд гарсан ч Баба анхны $N$ битийг сэргээх ёстой. Нэмэлт битийн тоог аль болох багасга."
       }
      ]
     },
     {
      "title": "Эхний ажиллуулалт",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int[] get_attachment(int[] source)"
       },
       {
        "type": "p",
        "text": "$N$ ширхэг 0 эсвэл 1 утга өгнө. Ард нь залгах $K$ ширхэг 0 эсвэл 1 утгыг буцаа. $K$ нь $2N$-ээс хэтрэхгүй. Эхний ажиллуулалтад тохиолдол бүрт нэг удаа дуудна."
       }
      ]
     },
     {
      "title": "Хоёр дахь ажиллуулалт",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int[] retrieve(int[] data)"
       },
       {
        "type": "p",
        "text": "Эх дараалал ба нэмэлтийг залгаад, хамгийн ихдээ нэг битийг сольсны дараах $N+K$ бит өгнө. Анхны $N$ битийг буцаа. Хоёр функц тусдаа процессод ажиллана. Тохиолдлуудын дараалал өөр байж болох тул түүнийг болон хуваалцсан санах ойг ашиглаж болохгүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "1-р дэд бодлого: $N=63$, $1\\le T\\le20\\,000$ (60 оноо). 2-р дэд бодлого: $N=255$, $1\\le T\\le200\\,000$ (40 оноо). Аль нэг тохиолдолд буруу сэргээвэл тухайн дэд бодлого 0 оноо. Бүгд зөв бол $Q$ нь тухайн дэд бодлогын бүх тохиолдол дахь хамгийн их $K$."
       },
       {
        "type": "table",
        "headers": [
         "1-р дэд бодлого",
         "Оноо",
         "2-р дэд бодлого",
         "Оноо"
        ],
        "rows": [
         [
          "$126 < Q$",
          "0",
          "$510 < Q$",
          "0"
         ],
         [
          "$64<Q\\le 126$",
          "3",
          "$256<Q\\le 510$",
          "2"
         ],
         [
          "$40<Q\\le 64$",
          "9",
          "$140<Q\\le 256$",
          "6"
         ],
         [
          "$20<Q\\le 40$",
          "18",
          "$35<Q\\le 140$",
          "12"
         ],
         [
          "$16<Q\\le 20$",
          "30",
          "$32\\le Q\\le 35$",
          "20"
         ],
         [
          "$12<Q\\le 16$",
          "36",
          "$16<Q<32$",
          "24"
         ],
         [
          "$7<Q\\le 12$",
          "48",
          "$9<Q\\le 16$",
          "32"
         ],
         [
          "$Q\\le 7$",
          "60",
          "$Q\\le 9$",
          "40"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Жишээнд [0,1,0]-ийг залгаад сүүлийн битийг сольжээ. Хүлээн авагч эхний $N$ битийг буцаав. Энэ нь зөвхөн энэ жишээнд ажиллаж байгаа болохоос ерөнхий шийдэл биш."
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "get_attachment([0,1,1,0,...,0,0,1])"
         ],
         [
          "program",
          "return",
          "[0,1,0]"
         ]
        ]
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "retrieve([0,1,1,0,...,0,0,1,0,1,1])"
         ],
         [
          "program",
          "return",
          "[0,1,1,0,...,0,0,1]"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд $T$ байна. Дараагийн $T$ мөр бүрд $c$ ба $N$ тэмдэгттэй эх 0/1 мөр өгнө. $c$ нь солих битийн 0-ээс эхэлсэн индекс ($-1\\le c\\le N+K-1$); $c=-1$ бол алдаа оруулахгүй. Шалгагч тохиолдол бүрийн дүнг нэг мөрөөр хэвлэж, зөв сэргээсэн бол $K$-г мөн хэвлэнэ."
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "IOI 2019 бэлтгэл тэмцээн. IOI архивын CC BY лицензтэй эхийг Erdene Club вебд зориулан найруулж, монгол хэлээр орчуулав."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi19/contest/day0/transfer.pdf"
         },
         {
          "label": "Лиценз",
          "url": "https://ioi.te.lv/locations/ioi19/contest/"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI19_transfer"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Data Transfer",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Araz sends Baba a sequence of $N$ bits followed by $K$ extra bits. At most one of the $N+K$ bits can flip in transit. Baba must recover the original $N$ bits whether there is no error or the error occurs at any position. Minimize the number of extra bits."
         }
        ]
       },
       {
        "title": "First run",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int[] get_attachment(int[] source)"
         },
         {
          "type": "p",
          "text": "Given the original $N$ bits as integers, return the $K$ bits to append. Every element must be 0 or 1 and the attachment cannot exceed $2N$ elements. The first run calls this once per scenario."
         }
        ]
       },
       {
        "title": "Second run",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int[] retrieve(int[] data)"
         },
         {
          "type": "p",
          "text": "The input is the $N+K$ transmitted bits after a possible flip. Return the original sequence of length $N$. The two functions run in separate processes, and the scenario orders can differ. The result must not depend on order or shared memory."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "Subtask 1: $N=63$, $1\\le T\\le20\\,000$ (60 points). Subtask 2: $N=255$, $1\\le T\\le200\\,000$ (40 points). Any incorrect reconstruction makes its subtask score zero. Otherwise $Q$ is the largest attachment length across all scenarios in that subtask."
         },
         {
          "type": "table",
          "headers": [
           "1-р дэд бодлого",
           "Оноо",
           "2-р дэд бодлого",
           "Оноо"
          ],
          "rows": [
           [
            "$126 < Q$",
            "0",
            "$510 < Q$",
            "0"
           ],
           [
            "$64<Q\\le 126$",
            "3",
            "$256<Q\\le 510$",
            "2"
           ],
           [
            "$40<Q\\le 64$",
            "9",
            "$140<Q\\le 256$",
            "6"
           ],
           [
            "$20<Q\\le 40$",
            "18",
            "$35<Q\\le 140$",
            "12"
           ],
           [
            "$16<Q\\le 20$",
            "30",
            "$32\\le Q\\le 35$",
            "20"
           ],
           [
            "$12<Q\\le 16$",
            "36",
            "$16<Q<32$",
            "24"
           ],
           [
            "$7<Q\\le 12$",
            "48",
            "$9<Q\\le 16$",
            "32"
           ],
           [
            "$Q\\le 7$",
            "60",
            "$Q\\le 9$",
            "40"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "This example appends [0,1,0] and flips the last transmitted bit. Returning the first $N$ bits works in this example, but is not a valid strategy in general."
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Value"
          ],
          "rows": [
           [
            "program",
            "call",
            "get_attachment([0,1,1,0,...,0,0,1])"
           ],
           [
            "program",
            "return",
            "[0,1,0]"
           ]
          ]
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Value"
          ],
          "rows": [
           [
            "program",
            "call",
            "retrieve([0,1,1,0,...,0,0,1,0,1,1])"
           ],
           [
            "program",
            "return",
            "[0,1,1,0,...,0,0,1]"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line contains $T$. Each of the next $T$ lines contains $c$ and the original $N$-character binary string. The flipped position $c$ is zero-based ($-1\\le c\\le N+K-1$); $-1$ means no flip. The local grader prints one verdict per scenario and prints $K$ for a successful reconstruction."
         }
        ]
       },
       {
        "title": "Source",
        "blocks": [
         {
          "type": "p",
          "text": "IOI 2019 practice contest. Erdene Club adapted the official CC BY statement for the web and added a Mongolian translation."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement",
            "url": "https://ioi.te.lv/locations/ioi19/contest/day0/transfer.pdf"
           },
           {
            "label": "License",
            "url": "https://ioi.te.lv/locations/ioi19/contest/"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI19_transfer"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi19/contest/day0/transfer.pdf",
    "sourceSha256": "7ed3b55000f8763bdefd76780b81c6f554a79709a545b1486d0454adffa31a0e",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi19/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI19_transfer",
   "tags": [
    "communication",
    "encoding",
    "bitmasks",
    "usaco guide"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Easy",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI19_transfer"
  ],
  "stage": "Warm-up",
  "reason": "",
  "reasonEn": "",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI20_squares",
   "title": "Painting Squares",
   "url": "https://oj.uz/problem/view/IOI20_squares",
   "rating": 1600,
   "statement": {
    "id": "statement-ioi20-squares",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Нүд будах",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Зүүнээс баруун тийш $0$-ээс $n-1$ хүртэл дугаарласан нүд бүрийг хар эсвэл цагаан өнгөөр буд. $1\\le k\\le n$ тоо сонго. Шалгагч $q$ үе бүрт нууц эхлэх индекс $x$ сонгоод $x,\\ldots,x+k-1$ байрлалын өнгийг өгнө. Самбараас хэтэрсэн байрлалыг тусад нь тэмдэглэнэ. Зөвхөн тэр цонхоор $x$-ийг тодорхойлдог байхаар будаж, $k$-г багасга."
       }
      ]
     },
     {
      "title": "Эхний ажиллуулалт",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int[] paint(int n)"
       },
       {
        "type": "p",
        "text": "Урт нь $n+1$ массив буцаа. Эхний $n$ элемент нь өнгө: 0 хар, 1 цагаан. Сүүлийн элемент нь $k$. Эхний ажиллуулалтад тохиолдол бүрт нэг удаа дуудна; шалгагч хариуг хадгална. Энэ үед find_location дуудагдахгүй."
       }
      ]
     },
     {
      "title": "Хоёр дахь ажиллуулалт",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int find_location(int n, int c[])"
       },
       {
        "type": "p",
        "text": "$c$ нь $k$ урттай. $c[i]$ нь $x+i$ байрлалын өнгө, харин уг нүд байхгүй бол $-1$. $x$-ийг буцаа. Хоёр дахь ажиллуулалтад тохиолдол бүрт $q$ удаа дуудах ба өмнөх ажиллуулалтын дурын тохиолдлыг сонгож болно. Энэ удаа paint дуудагдахгүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le r\\le10$, $2\\le n,q\\le1000$, $-1\\le c[i]\\le1$ ($0\\le i<k$). Эхний гурван дэд бодлогод $k$-ийн дээд хязгаар 1000, 100, 70; оноо 10, 15, 20. 4-р дэд бодлогод $k\\le30$ ба оноо нь бүх тохиолдлын хамгийн их $k$ буюу $m$-ээс хамаарна."
       },
       {
        "type": "table",
        "headers": [
         "$m$",
         "Оноо"
        ],
        "rows": [
         [
          "$m\\ge 30$",
          "0"
         ],
         [
          "$10<m<30$",
          "$55(30-m)/20$"
         ],
         [
          "$m\\le 10$",
          "55"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Таван нүдийг хар, хар, цагаан, хар, цагаан гэж будаад $k=3$ сонгосон жишээ."
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "paint(5)"
         ],
         [
          "program",
          "return",
          "[0,0,1,0,1,3]"
         ]
        ]
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "find_location(5, [0,1,0])"
         ],
         [
          "program",
          "return",
          "1"
         ]
        ]
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "find_location(5, [1,0,1])"
         ],
         [
          "program",
          "return",
          "2"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд $r$. Тохиолдол бүрт $n,q$ ба дараагийн $q$ мөрд дуудлага бүрийн нууц $x$ өгнө. Локал шалгагч хоёр функцийг нэг процессод ажиллуулна. Эхний мөрд $m$, цааш тохиолдлуудын оролтын дарааллаар буцаасан $x$ утгуудыг тус тусад нь хэвлэнэ."
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "IOI 2020 бэлтгэл тэмцээн. IOI архивын CC BY лицензтэй эхийг Erdene Club вебд зориулан найруулж, монгол хэлээр орчуулав."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi20/contest/day0/squares.pdf"
         },
         {
          "label": "Лиценз",
          "url": "https://ioi.te.lv/locations/ioi20/contest/"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI20_squares"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Painting Squares",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Paint a row of $n$ squares indexed from $0$ to $n-1$, each either black or white, and choose $1\\le k\\le n$. In each of $q$ rounds the grader selects a hidden starting index $x$ and shows the colours at $x,\\ldots,x+k-1$, flagging positions past the end. The visible window alone must identify $x$. Minimize $k$."
         }
        ]
       },
       {
        "title": "First run",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int[] paint(int n)"
         },
         {
          "type": "p",
          "text": "Return an array of length $n+1$: the first $n$ values are colours (0 for black, 1 for white), and the last is $k$. In the first run the grader calls this once per scenario and stores its result. It does not call find_location."
         }
        ]
       },
       {
        "title": "Second run",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int find_location(int n, int c[])"
         },
         {
          "type": "p",
          "text": "The array $c$ has length $k$. Its element $c[i]$ gives the colour at $x+i$, or $-1$ when that square does not exist. Return $x$. The second run calls this $q$ times per scenario; a call may refer to any first-run scenario. It does not call paint."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le r\\le10$, $2\\le n,q\\le1000$, $-1\\le c[i]\\le1$ ($0\\le i<k$). The first three subtasks cap $k$ at 1000, 100, and 70, for 10, 15, and 20 points. In subtask 4, $k\\le30$; the score depends on $m$, the largest $k$ across scenarios."
         },
         {
          "type": "table",
          "headers": [
           "$m$",
           "Оноо"
          ],
          "rows": [
           [
            "$m\\ge 30$",
            "0"
           ],
           [
            "$10<m<30$",
            "$55(30-m)/20$"
           ],
           [
            "$m\\le 10$",
            "55"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "The five squares are black, black, white, black, white, with window size 3."
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Value"
          ],
          "rows": [
           [
            "program",
            "call",
            "paint(5)"
           ],
           [
            "program",
            "return",
            "[0,0,1,0,1,3]"
           ]
          ]
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Value"
          ],
          "rows": [
           [
            "program",
            "call",
            "find_location(5, [0,1,0])"
           ],
           [
            "program",
            "return",
            "1"
           ]
          ]
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Value"
          ],
          "rows": [
           [
            "program",
            "call",
            "find_location(5, [1,0,1])"
           ],
           [
            "program",
            "return",
            "2"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line is $r$. Each scenario starts with $n,q$, followed by $q$ lines containing the hidden indices. The local grader calls both functions in one process. It prints $m$ first, followed by one returned index per call, in input order."
         }
        ]
       },
       {
        "title": "Source",
        "blocks": [
         {
          "type": "p",
          "text": "IOI 2020 practice contest. Erdene Club adapted the official CC BY statement for the web and added a Mongolian translation."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement",
            "url": "https://ioi.te.lv/locations/ioi20/contest/day0/squares.pdf"
           },
           {
            "label": "License",
            "url": "https://ioi.te.lv/locations/ioi20/contest/"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI20_squares"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi20/contest/day0/squares.pdf",
    "sourceSha256": "3b16c83c343946feadf265745c56d66eefe76bdb23bd8f5c86192a1a77304fc6",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi20/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI20_squares",
   "tags": [
    "communication",
    "encoding",
    "constructive algorithms"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07"
  },
  "old": null,
  "aliases": [
   "IOI20_squares"
  ],
  "stage": "Standard",
  "reason": "",
  "reasonEn": "",
  "inLesson": false
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI13_cave",
   "title": "Cave",
   "url": "https://oj.uz/problem/view/IOI13_cave",
   "rating": 1700,
   "statement": {
    "id": "statement-ioi13-cave",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Агуй",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Агуйн хонгилд дараалсан $N$ хаалга бий. Тэднийг үүднээс эхлэн $0$-ээс $N-1$ хүртэл дугаарлана. Үүдэнд мөн адил дугаартай $N$ унтраалга байрладаг. Унтраалга бүр өөр өөр хаалгыг удирдах боловч аль нь аль хаалгатай холбогдсоныг та мэдэхгүй."
       },
       {
        "type": "p",
        "text": "Унтраалга хоёр байрлалтай: $0$ нь дээш, $1$ нь доош. Удирдаж буй хаалга нь зөвхөн уг унтраалга зөв байрлалд байх үед нээгдэнэ. Дурын байрлалуудыг тавьж туршихад та зөвхөн хамгийн түрүүнд таарах хаалттай хаалганы дугаарыг мэднэ. Унтраалга бүрийн зөв байрлал болон түүнд харгалзах хаалгыг ол."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функц ба асуулга",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "#include \"cave.h\"\n\nvoid exploreCave(int N);"
       },
       {
        "type": "p",
        "text": "Шалгагч таны `exploreCave(N)` функцийг дуудна. $N$ нь хаалга болон унтраалгын тоо. Та дараах функцийг ашиглаж болно."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "int tryCombination(int S[]);"
       },
       {
        "type": "p",
        "text": "`S` нь $N$ урттай массив; `S[i]` нь $i$ дугаар унтраалгын турших байрлал. Функц хаалттай хаалгануудаас хамгийн бага дугаартайг нь буцаана. Бүх хаалга нээлттэй бол $-1$ буцаана. Нэг дуудлага хамгийн ихдээ $O(N)$ хугацаа авна."
       }
      ]
     },
     {
      "title": "Хариу өгөх",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void answer(int S[], int D[]);"
       },
       {
        "type": "p",
        "text": "Олсон хариугаа өгөхдөө `answer`-ийг дуудна. Хоёр массив тус бүр $N$ урттай: `S[i]` нь $i$ дугаар унтраалгын зөв байрлал, `D[i]` нь тухайн унтраалгаар удирдах хаалганы дугаар. Уг дуудлага утга буцаахгүй, программыг дуусгана."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le N\\le 5000$. `tryCombination`-ийг дээд тал нь $70000$ удаа дуудаж болно. Хугацаа: 2 секунд. Санах ой: 32 MiB."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "12",
          "Бүх $i$-д `D[i] = i`."
         ],
         [
          "2",
          "13",
          "Бүх $i$-д `S[i] = 0`."
         ],
         [
          "3",
          "21",
          "$N\\le100$."
         ],
         [
          "4",
          "30",
          "$N\\le2000$."
         ],
         [
          "5",
          "24",
          "Нэмэлт нөхцөлгүй."
         ]
        ]
       }
      ]
     },
     {
      "title": "Функцийн дуудлагын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Шалгагч `exploreCave(4)`-ийг дуудсан гэж үзье. Дараах нь албан ёсны жишээний гурван асуулга."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "grader",
          "call",
          "tryCombination([1,0,1,1])"
         ],
         [
          "grader",
          "return",
          "1"
         ],
         [
          "grader",
          "call",
          "tryCombination([0,1,1,0])"
         ],
         [
          "grader",
          "return",
          "3"
         ],
         [
          "grader",
          "call",
          "tryCombination([1,1,1,0])"
         ],
         [
          "grader",
          "return",
          "-1"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Эхний туршилтаар $1$ дугаар хаалга хамгийн түрүүнд хаалттай байна. Хоёр дахь туршилтаар $0,1,2$ дугаар хаалга нээлттэй, $3$ дугаар хаалга хаалттай. Гурав дахь туршилтаар бүгд нээлттэй. Программ эцэст нь `answer([1,1,1,0], [3,1,0,2])` гэж дуудаад дуусна. Энэ дуудлагаас хариу утга ирэхгүй."
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээ шалгагч `cave.in` файлын эхний мөрөөс $N$-ийг, дараагийн хоёр мөрөөс унтраалгын зөв байрлалууд ба тэдгээрийн удирдах хаалганы дугааруудыг уншина. Доорх нь дээрх жишээний локал файл бөгөөд илгээх программын стандарт оролт биш."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4\n1 1 1 0\n3 1 0 2"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогчид: Amaury Pouly, Arthur Charguéraud. IOI 2013, хоёрдугаар өдөр, нэгдүгээр бодлого. Эх бодлого CC BY лицензтэй. Erdene Club нөхцөлийг вебд зориулан хоёр хэлээр дахин найруулж, жишээг функцийн дуудлагын хүснэгтээр үзүүлэв."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://www.ioi2013.org/wp-content/uploads/tasks/day2/cave/cave.pdf"
         },
         {
          "label": "Архивын монгол орчуулга",
          "url": "https://www.ioi2013.org/wp-content/uploads/tasks/day2/cave/cave%20-%20MNG%20%28mn%29.pdf"
         },
         {
          "label": "Зохиогч ба лиценз",
          "url": "https://www.ioi2013.org/competition/tasks/"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI13_cave"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Cave",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "A passage has $N$ doors in order of distance from the entrance, numbered $0$ to $N-1$. At the entrance are $N$ switches, also numbered $0$ to $N-1$. Each controls a different door, but the mapping is hidden."
         },
         {
          "type": "p",
          "text": "A switch can point up ($0$) or down ($1$). Its door is open exactly when the switch is in its designated position. In each trial, you may set every switch and learn only the smallest number of a closed door, if any. Find both the designated position and the associated door for every switch."
         }
        ]
       },
       {
        "title": "Entry point and query",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "#include \"cave.h\"\n\nvoid exploreCave(int N);"
         },
         {
          "type": "p",
          "text": "The grader invokes your `exploreCave(N)` with the number of doors and switches. The grader supplies the following function."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "int tryCombination(int S[]);"
         },
         {
          "type": "p",
          "text": "Pass an array of length $N$, where `S[i]` is the proposed position of switch $i$. The result is the smallest index of a closed door, or $-1$ when none is closed. A call takes at most $O(N)$ time."
         }
        ]
       },
       {
        "title": "Reporting your result",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void answer(int S[], int D[]);"
         },
         {
          "type": "p",
          "text": "Report your findings to the grader using two arrays of length $N$: `S[i]` is the correct position of switch $i$, while `D[i]` is the index of the door it controls. This call exits the program rather than returning."
         }
        ]
       },
       {
        "title": "Limits and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le N\\le 5000$. Use at most $70000$ calls to `tryCombination`. Time: 2 seconds. Memory: 32 MiB."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Extra restriction"
          ],
          "rows": [
           [
            "1",
            "12",
            "For every $i$, `D[i] = i`."
           ],
           [
            "2",
            "13",
            "For every $i$, `S[i] = 0`."
           ],
           [
            "3",
            "21",
            "$N\\le100$."
           ],
           [
            "4",
            "30",
            "$N\\le2000$."
           ],
           [
            "5",
            "24",
            "No extra restriction."
           ]
          ]
         }
        ]
       },
       {
        "title": "Sample API session",
        "blocks": [
         {
          "type": "p",
          "text": "Suppose the grader invokes `exploreCave(4)`. These are the three queries from the official sample."
         },
         {
          "type": "table",
          "headers": [
           "Function executed by",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "grader",
            "call",
            "tryCombination([1,0,1,1])"
           ],
           [
            "grader",
            "return",
            "1"
           ],
           [
            "grader",
            "call",
            "tryCombination([0,1,1,0])"
           ],
           [
            "grader",
            "return",
            "3"
           ],
           [
            "grader",
            "call",
            "tryCombination([1,1,1,0])"
           ],
           [
            "grader",
            "return",
            "-1"
           ]
          ]
         },
         {
          "type": "p",
          "text": "The first trial encounters a closed door at index $1$. In the second, doors $0,1,2$ are open and door $3$ is closed. The third opens every door. The program then calls `answer([1,1,1,0], [3,1,0,2])` to finish; there is no return event."
         }
        ]
       },
       {
        "title": "Local grader",
        "blocks": [
         {
          "type": "p",
          "text": "The official sample grader reads $N$ from line one of `cave.in`, the correct switch positions from line two, and their respective door indices from line three. This is the local file for the session above, not standard input for your submission."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4\n1 1 1 0\n3 1 0 2"
         }
        ]
       },
       {
        "title": "Source and licence",
        "blocks": [
         {
          "type": "p",
          "text": "By Amaury Pouly and Arthur Charguéraud. IOI 2013, Day 2, Problem 1. The original is licensed under CC BY. Erdene Club adapted the text for the web in both languages and reformatted the sample as a function trace."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://www.ioi2013.org/wp-content/uploads/tasks/day2/cave/cave.pdf"
           },
           {
            "label": "Archived Mongolian translation",
            "url": "https://www.ioi2013.org/wp-content/uploads/tasks/day2/cave/cave%20-%20MNG%20%28mn%29.pdf"
           },
           {
            "label": "Authors and licence",
            "url": "https://www.ioi2013.org/competition/tasks/"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI13_cave"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www.ioi2013.org/wp-content/uploads/tasks/day2/cave/cave.pdf",
    "sourceSha256": "7a9afbce1b706f4d17e2021f5b64955d40ea8cf539af20021336df3c3379c02a",
    "rightsBasis": "licensed",
    "rightsReference": "https://www.ioi2013.org/competition/tasks/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI13_cave",
   "tags": [
    "interactive",
    "usaco guide",
    "binary search"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Easy",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI13_cave",
   "cave",
   "ioi13p4"
  ],
  "stage": "Standard",
  "reason": "Шалгагчийн хариугаар хаалга бүрийг удирддаг унтраалга болон зөв байрлалыг нь олно.",
  "reasonEn": "Use grader responses to find which switch controls each door and which position opens it.",
  "inLesson": true
 },
 {
  "body": {
   "source": "JOI",
   "ref": "JOI15_navigation",
   "title": "Navigation",
   "url": "https://qoj.ac/problem/1212",
   "rating": 2100,
   "statement": {
    "id": "statement-joi15-navigation",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Зам заах",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "IOI архипелагт $1$-ээс $N$ хүртэл дугаарласан $N$ арал бий. $0$-ээс $N-2$ хүртэл дугаарласан $N-1$ гүүр тус бүр хоёр арлыг хоёр чиглэлд холбоно. Бүх арал хоорондоо хүрч болох тул гүүрнүүд мод үүсгэнэ."
       },
       {
        "type": "p",
        "text": "Анна $T$ арал дээр амьдардаг. Тэр бүх гүүр болон $T$-г мэддэг ч Бруно аль $S$ аралд буухыг мэдэхгүй. Бруно ирэхээс өмнө Анна арал бүрт нэг бүхэл тоотой туг байрлуулна."
       },
       {
        "type": "p",
        "text": "Бруно зөвхөн $S$, түүний туг, мөн $S$-тэй шууд гүүрээр холбогдсон бүх арлын дугаар, тугийг харна. $S=T$ бол $S$-ийг, үгүй бол $T$ рүү хүрэх хамгийн цөөн гүүртэй замын эхний хөршийг олно. Анна, Бруногийн хоёр стратегийг хэрэгжүүл."
       }
      ]
     },
     {
      "title": "Анна: туг байрлуулах",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Anna(int K, int N, int T, int A[], int B[]);"
       },
       {
        "type": "p",
        "text": "Шалгагч энэ функцийг нэг удаа дуудна. $K$ нь дэд бодлогын дугаар, $N$ нь арлын тоо, $T$ нь Аннагийн арал. $A$ ба $B$ нь $N-1$ урттай: $0\\le i\\le N-2$ үед $i$-р гүүр $A[i]$ ба $B[i]$ арлыг холбоно."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void Flag(int I, int V);"
       },
       {
        "type": "p",
        "text": "Арал бүрт яг нэг удаа `Flag(I,V)` дуудан $I$ аралд $V$ тоотой туг байрлуул. $1\\le I\\le N$, $0\\le V\\le N$; дэд бодлогод $V$-г цааш хязгаарлаж болно. Хүчингүй дуудлага гарвал шалгалт зогсоно."
       }
      ]
     },
     {
      "title": "Бруно: дараагийн алхам",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Bruno(int K, int S, int F, int L, int P[], int Q[]);"
       },
       {
        "type": "p",
        "text": "Аннагийн дараа тусдаа процесс энэ функцийг нэг удаа дуудна. $K$ нь дэд бодлогын дугаар, $S$ нь Бруногийн буусан арал, $F$ нь түүний туг, $L$ нь шууд хөршийн тоо. $P$ ба $Q$ нь $L$ урттай бөгөөд $Q[j]$ нь $P[j]$ арал дээрх туг."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void Answer(int X);"
       },
       {
        "type": "p",
        "text": "Яг нэг удаа дууд. $X$ нь $S$ эсвэл $P$-ийн нэг утга байх ёстой. $S=T$ бол $X=S$; бусад тохиолдолд $X$ нь $T$ хүртэлх хамгийн богино замын дараагийн арал."
       },
       {
        "type": "p",
        "text": "Анхны тэмцээнд ижил хэлээр Anna.c ба Bruno.c, эсвэл Anna.cpp ба Bruno.cpp гэсэн хоёр файл өгнө. Дотоод функц, глобал хувьсагчаа static гэж зарла. Жинхэнэ шалгалтад тусдаа хоёр процесс ажилладаг тул глобал утга дамжихгүй. Шийдэл стандарт оролт, гаралт болон файл ашиглан харилцах ёсгүй. QOJ-д илгээхдээ тухайн шүүгчийн загварыг дага."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\le N\\le100000$, $1\\le K\\le4$, мөн $S$, $T$, $A[i]$, $B[i]$ бүгд $1$-ээс $N$ хүртэл байна. Гүүрнүүд бүх арлыг холбоно."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого (K)",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "10",
          "Нэмэлт хязгаарлалтгүй."
         ],
         [
          "2",
          "15",
          "Туг дээрх утга $0$, $1$ эсвэл $2$ байна."
         ],
         [
          "3",
          "20",
          "Туг дээрх утга $0$ эсвэл $1$. Яг хоёр хөрштэй арал байхгүй, $S\\ne T$."
         ],
         [
          "4",
          "55",
          "Туг дээрх утга $0$ эсвэл $1$."
         ]
        ]
       },
       {
        "type": "table",
        "headers": [
         "Код",
         "Буруу хариуны шалтгаан"
        ],
        "rows": [
         [
          "1",
          "I нь [1, N] завсраас гадуур."
         ],
         [
          "2",
          "Нэг аралд давтан туг байрлуулсан."
         ],
         [
          "3",
          "V нь [0, N] завсраас гадуур."
         ],
         [
          "4",
          "Flag-ийн дуудлагын тоо N биш."
         ],
         [
          "5",
          "X нь S ч биш, P-д ч байхгүй."
         ],
         [
          "6",
          "Answer-ийг нэгээс олон удаа дуудсан."
         ],
         [
          "7",
          "Answer-ийг дуудаагүй."
         ],
         [
          "8",
          "S = T боловч X нь T биш."
         ],
         [
          "9",
          "S ≠ T бөгөөд X нь дараагийн зөв арал биш."
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд Бруно $3$ аралд бууж, Анна $2$ арал дээр байна. $3$ ба $2$ шууд холбогдсон тул хариу нь $2$. Жишээнд үзүүлсэн тугнууд нь бүх боломжит оролтод тохирох стратеги биш."
       },
       {
        "type": "table",
        "headers": [
         "Ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага / утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "Anna(1, 5, 2, [1,3,3,4], [3,2,4,5])"
         ],
         [
          "grader",
          "call",
          "Flag(1,1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Flag(2,1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Flag(3,0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Flag(4,0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Flag(5,1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ],
         [
          "program",
          "call",
          "Bruno(1, 3, 0, 3, [2,1,4], [1,1,0])"
         ],
         [
          "grader",
          "call",
          "Answer(2)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Тэмцээний жишээ шалгагч `N S T K`, дараагийн $N-1$ мөрд `A[i] B[i]`, эцэст нь хүлээгдэж буй зөв хариу $Y$-г уншина. Албан ёсны жишээний хувьд эхний мөр `5 3 2 1`, дараагийн хосууд `1 3`, `3 2`, `3 4`, `4 5`, эцсийн мөр `2`."
       },
       {
        "type": "p",
        "text": "Зөв бол тугны хамгийн их утгыг Accepted : V_max = 2 хэлбэрээр, буруу бол Wrong Answer [1] хэлбэрээр алдааны кодтой нь үзүүлнэ. Локал шалгагч нэг процесс ашигладаг нь жинхэнэ шалгалтаас ялгаатай."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "g++ -std=c++11 -O2 -o grader grader.cpp Anna.cpp Bruno.cpp"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Японы мэдээлэл зүйн олимпиадын хороо • JOI 2014/2015, хаврын бэлтгэл, 3-р өдөр. Япон эхийг Erdene Club Монгол, Англи хэлээр хөрвүүлж, жишээг дуудлагын хүснэгтээр үзүүлэв. Энэ хоёр хувилбар CC BY-SA 4.0 лицензтэй."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны эх",
          "url": "https://www2.ioi-jp.org/camp/2015/2015-sp-tasks/2015-sp-d3.pdf"
         },
         {
          "label": "JOI-ийн лицензийн журам",
          "url": "https://www2.ioi-jp.org/joi/task_license.html"
         },
         {
          "label": "CC BY-SA 4.0",
          "url": "https://creativecommons.org/licenses/by-sa/4.0/"
         },
         {
          "label": "Бодолт илгээх",
          "url": "https://qoj.ac/problem/1212"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Navigation",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "The IOI archipelago has $N$ islands numbered from $1$ to $N$ and $N-1$ bidirectional bridges numbered from $0$ to $N-2$. Every island is reachable from every other island, so the bridges form a tree."
         },
         {
          "type": "p",
          "text": "Anna knows all the bridges and the location of her home island $T$, but does not know the landing island $S$ of Bruno. Before Bruno arrives, Anna assigns one integer flag to each island."
         },
         {
          "type": "p",
          "text": "Bruno sees only $S$, its flag, and the IDs and flags of all immediate neighbors of $S$. If $S=T$, report $S$; otherwise, report the first neighboring island on the route from $S$ to $T$ that uses the fewest bridges. Implement both roles."
         }
        ]
       },
       {
        "title": "Anna: place flags",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Anna(int K, int N, int T, int A[], int B[]);"
         },
         {
          "type": "p",
          "text": "The grader invokes this once. $K$ is the subtask number, $N$ is the number of islands, and $T$ is the home island. Arrays $A$ and $B$ have length $N-1$: bridge $i$ joins $A[i]$ and $B[i]$ for $0\\le i\\le N-2$."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void Flag(int I, int V);"
         },
         {
          "type": "p",
          "text": "Call `Flag(I,V)` exactly once per island to associate value $V$ with island $I$. Require $1\\le I\\le N$ and $0\\le V\\le N$; subtasks can limit $V$ further. An invalid call ends judging."
         }
        ]
       },
       {
        "title": "Bruno: pick the next island",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Bruno(int K, int S, int F, int L, int P[], int Q[]);"
         },
         {
          "type": "p",
          "text": "After Anna finishes, a separate process invokes this once. $K$ is the subtask, $S$ is the landing island, $F$ is its flag, and $L$ is the number of its immediate neighbors. Arrays $P$ and $Q$ have length $L$; $Q[j]$ is the flag of island $P[j]$."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void Answer(int X);"
         },
         {
          "type": "p",
          "text": "Call this once with $X$ equal to $S$ or an entry of $P$. Choose $S$ exactly when $S=T$; otherwise choose the first neighboring island on the shortest route to $T$."
         },
         {
          "type": "p",
          "text": "The original contest used two source files in the same language: Anna.c and Bruno.c, or Anna.cpp and Bruno.cpp. Declare internal helpers and globals static. The real grader runs separate processes, so globals cannot transfer information. Do not communicate through stdin, stdout or files. Follow the judge’s submission template on QOJ."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\le N\\le100000$, $1\\le K\\le4$, and $S$, $T$, $A[i]$, and $B[i]$ are all between $1$ and $N$. The bridge network is connected."
         },
         {
          "type": "table",
          "headers": [
           "Subtask (K)",
           "Points",
           "Additional conditions"
          ],
          "rows": [
           [
            "1",
            "10",
            "No additional limits."
           ],
           [
            "2",
            "15",
            "Each flag value is at most $2$."
           ],
           [
            "3",
            "20",
            "Flag values are binary, no island has degree two, and $S\\ne T$."
           ],
           [
            "4",
            "55",
            "Flag values are binary."
           ]
          ]
         },
         {
          "type": "table",
          "headers": [
           "Code",
           "Wrong answer condition"
          ],
          "rows": [
           [
            "1",
            "I is outside [1, N]."
           ],
           [
            "2",
            "More than one flag for the same island."
           ],
           [
            "3",
            "V is outside [0, N]."
           ],
           [
            "4",
            "The total number of Flag calls is not N."
           ],
           [
            "5",
            "X is neither S nor a member of P."
           ],
           [
            "6",
            "Answer was called more than once."
           ],
           [
            "7",
            "Answer was not called."
           ],
           [
            "8",
            "S equals T but X is not T."
           ],
           [
            "9",
            "S differs from T and X is not the correct next island."
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: grader API calls",
        "blocks": [
         {
          "type": "p",
          "text": "In the official example, Bruno lands on island $3$ and Anna lives on island $2$. These islands share a bridge, so $2$ is the answer. The displayed flag assignments do not constitute a general strategy."
         },
         {
          "type": "table",
          "headers": [
           "Executing side",
           "Event",
           "Call / value"
          ],
          "rows": [
           [
            "program",
            "call",
            "Anna(1, 5, 2, [1,3,3,4], [3,2,4,5])"
           ],
           [
            "grader",
            "call",
            "Flag(1,1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Flag(2,1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Flag(3,0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Flag(4,0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Flag(5,1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ],
           [
            "program",
            "call",
            "Bruno(1, 3, 0, 3, [2,1,4], [1,1,0])"
           ],
           [
            "grader",
            "call",
            "Answer(2)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The contest sample grader reads `N S T K`, then the $N-1$ bridge pairs `A[i] B[i]`, then the expected answer $Y$. In the official sample, the first line is `5 3 2 1`, the pairs are `1 3`, `3 2`, `3 4`, `4 5`, and the last line is `2`."
         },
         {
          "type": "p",
          "text": "A correct result produces a line such as Accepted : V_max = 2 with the maximum flag value. An incorrect result includes the failure code, as in Wrong Answer [1]. Unlike official judging, this local grader uses one process."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "g++ -std=c++11 -O2 -o grader grader.cpp Anna.cpp Bruno.cpp"
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Japanese Olympiad in Informatics committee • JOI 2014/2015 spring training camp, day 3. Erdene Club translated the Japanese text into Mongolian and English and reformatted the example as a call trace. These versions are licensed under CC BY-SA 4.0."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement",
            "url": "https://www2.ioi-jp.org/camp/2015/2015-sp-tasks/2015-sp-d3.pdf"
           },
           {
            "label": "JOI licensing policy",
            "url": "https://www2.ioi-jp.org/joi/task_license.html"
           },
           {
            "label": "CC BY-SA 4.0",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/"
           },
           {
            "label": "Submit to external judge",
            "url": "https://qoj.ac/problem/1212"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www2.ioi-jp.org/camp/2015/2015-sp-tasks/2015-sp-d3.pdf",
    "sourceSha256": "4bc3bec96621e5926d0ea2dfddda832b7f53fa0d85403d1afdfba7d4267c7c2a",
    "rightsBasis": "licensed",
    "rightsReference": "https://www2.ioi-jp.org/joi/task_license.html",
    "license": "CC BY-SA 4.0",
    "attribution": "Japanese Olympiad in Informatics committee, JOI 2014/2015 spring training camp, day 3",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "JOI15_navigation",
   "tags": [
    "communication",
    "interactive",
    "trees",
    "usaco guide",
    "graphs"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "JOI15_navigation",
   "navigation",
   "JOISC15_navigation",
   "1212",
   "qoj-1212"
  ],
  "stage": "Application",
  "reason": "Арлуудад тоон тэмдэг тавьж, хөрш арлуудын тэмдгийг л харж чаддаг аялагчид чиглэл заана.",
  "reasonEn": "Label islands to guide a traveler who can see only local labels.",
  "inLesson": true
 },
 {
  "body": {
   "source": "JOI",
   "ref": "JOI18_airline",
   "title": "Airline Route Map",
   "url": "https://oj.uz/problem/view/JOI18_airline",
   "rating": 2300,
   "statement": {
    "id": "statement-joi18-airline",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Нислэгийн шугамын зураг",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "JOI улсын $0$-ээс $N-1$ хүртэл дугаарласан арлуудын хооронд $M$ хоёр чиглэлтэй нислэгийн шугам бий. $i$-р шугам $A_i$ болон $B_i$ арлыг холбоно. Алис энэ дугаарлалттай бүтэн сүлжээг Бобд дамжуулах ёстой."
       },
       {
        "type": "p",
        "text": "Алис өөрийн сонгосон, $V$ оройтой, $U$ ирмэгтэй энгийн чиглэлгүй $G$ графыг илгээнэ. Дамжуулах суваг оройн дугааруудад дурын сэлгэмэл хэрэглэж, дараа нь ирмэгүүдийн дарааллыг өөрчилнө. Боб $V$, $U$ болон өөрчлөгдсөн ирмэгийн жагсаалтыг л харна. oj.uz шүүгч ирмэг бүрийн хоёр үзүүрийн бичигдсэн дарааллыг бас сольж болно."
       },
       {
        "type": "p",
        "text": "Боб анхны сүлжээг, арлуудын анхны дугаарын хамт, бүх сэлгэмэлд алдаагүй сэргээх ёстой. Алисын илгээх графын $V$-г аль болох бага байлга."
       }
      ]
     },
     {
      "title": "Алис: граф байгуулах",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Alice(int N, int M, int A[], int B[]);"
       },
       {
        "type": "p",
        "text": "`Alice.cpp` файлд `Alicelib.h` оруул. Шалгагч энэ функцийг тест бүрд нэг удаа дуудна. $N$, $M$ нь анхны сүлжээний арлын болон шугамын тоо. $A$, $B$ массивуудын урт $M$."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void InitG(int V, int U);\nvoid MakeG(int pos, int C, int D);"
       },
       {
        "type": "p",
        "text": "Эхлээд яг нэг удаа `InitG(V,U)` дууд: $1\\le V\\le1500$, $0\\le U\\le V(V-1)/2$. Дараа нь $0$-ээс $U-1$ хүртэлх байрлал тус бүрт `MakeG(pos,C,D)` яг нэг удаа дууд. $0\\le C,D<V$, $C\\ne D$. Аль ч эрэмбээр нэг ижил хоёр үзүүртэй ирмэг давтаж болохгүй."
       }
      ]
     },
     {
      "title": "Боб: анхны сүлжээг сэргээх",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Bob(int V, int U, int C[], int D[]);"
       },
       {
        "type": "p",
        "text": "`Bob.cpp` файлд `Boblib.h` оруул. Тест бүрд нэг удаа дуудагдана. $C$, $D$ нь $U$ урттай массив бөгөөд дахин дугаарласан $G$ графын ирмэгүүдийг өгнө."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void InitMap(int N, int M);\nvoid MakeMap(int A, int B);"
       },
       {
        "type": "p",
        "text": "Эхлээд `InitMap(N,M)`-г яг нэг удаа, дараа нь `MakeMap(A,B)`-г яг $M$ удаа дууд. Сэргээсэн $N$, $M$ бодит утгатай тэнцэнэ. $0\\le A,B<N$, $A\\ne B$. Анхны нислэгийн шугам бүрийг яг нэг удаа, аль ч эрэмбээр мэдээл."
       },
       {
        "type": "p",
        "text": "Жинхэнэ шалгалтад хоёр тусдаа процесс ажилладаг тул глобал утга дамжихгүй. Тэмцээний нэг файл болгож холбодог шалгагчтай зөрчилдөхгүйн тулд дотоод функц, глобал хувьсагчаа static гэж зарла. Стандарт оролт, гаралт болон өөр файлууд ашиглаж болохгүй. Алдаа шалгах мэдээллийг стандарт алдааны урсгалд бичиж болно."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le N\\le1000$, $0\\le M\\le N(N-1)/2$. $0\\le A_i,B_i<N$; өөртэйгөө холбогдсон эсвэл давхардсан нислэгийн шугам байхгүй."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "22",
          "$N\\le10$"
         ],
         [
          "2",
          "15",
          "$N\\le40$"
         ],
         [
          "3",
          "63",
          "Нэмэлт хязгаарлалтгүй."
         ]
        ]
       },
       {
        "type": "p",
        "text": "1, 2-р дэд бодлогод бүх тест зөв бол бүтэн оноо авна. 3-р дэд бодлогын бүх тест зөв бол $d$ нь тэдгээр тест дэх $V-N$-ийн хамгийн их утга; оноог доорх хүснэгтээр олно."
       },
       {
        "type": "table",
        "headers": [
         "Хамгийн их зөрүү $d$",
         "Оноо"
        ],
        "rows": [
         [
          "$101\\le d$",
          "0"
         ],
         [
          "$21\\le d\\le100$",
          "$13+\\lfloor(100-d)/4\\rfloor$"
         ],
         [
          "$13\\le d\\le20$",
          "$33+3(20-d)$"
         ],
         [
          "$d\\le12$",
          "63"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд $4$ аралтай, $0$ арал нь $1$, $2$, $3$-тай холбогдоно. Алис энэ графыг шууд илгээхэд суваг төв оройг $2$ болгон дахин дугаарлажээ. Дараах хүснэгтэд зөвхөн энэ оролтын боломжит дуудлагуудыг үзүүлэв; анхны графыг шууд илгээх нь ерөнхий тохиолдолд хангалтгүй."
       },
       {
        "type": "table",
        "headers": [
         "Ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага / утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "Alice(4, 3, [0,0,0], [1,2,3])"
         ],
         [
          "grader",
          "call",
          "InitG(4,3)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeG(0,0,1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeG(1,0,2)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeG(2,0,3)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ],
         [
          "program",
          "call",
          "Bob(4, 3, [2,2,2], [3,0,1])"
         ],
         [
          "grader",
          "call",
          "InitMap(4,3)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeMap(0,1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeMap(0,2)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "MakeMap(0,3)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Жишээ шалгагч эхний мөрөөс $N$, $M$, дараагийн $M$ мөрөөс $A_i,B_i$-г уншина. Зөв бол `Accepted.` болон $V$-г, буруу бол `Wrong Answer [код]` хэлбэрийн нэг алдаа гаргана. Локал шалгагч нэг процесс ашиглана. Зохион байгуулагчийн архивын шинэчилсэн загвар файлуудыг ашигла."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "g++ -std=c++14 -O2 -o grader grader.cpp Alice.cpp Bob.cpp"
       },
       {
        "type": "code",
        "language": "Input",
        "text": "5 7\n0 1\n0 2\n1 3\n1 4\n3 4\n2 3\n2 4"
       }
      ]
     },
     {
      "title": "Шалгагчийн алдааны кодууд",
      "blocks": [
       {
        "type": "table",
        "headers": [
         "Код",
         "Шалтгаан"
        ],
        "rows": [
         [
          "1",
          "V зөвшөөрсөн завсраас гадуур."
         ],
         [
          "2",
          "U зөвшөөрсөн завсраас гадуур."
         ],
         [
          "3",
          "MakeG-д дамжуулсан дугаар зөвшөөрсөн завсраас гадуур."
         ],
         [
          "4",
          "MakeG ирмэгийн дугаарыг давтан ашигласан."
         ],
         [
          "5",
          "MakeG-ийн үзүүрийн дугаар буруу эсвэл хоёр үзүүр нь ижил."
         ],
         [
          "6",
          "InitG-г хоёр удаа дуудсан."
         ],
         [
          "7",
          "InitG-ээс өмнө MakeG-г дуудсан."
         ],
         [
          "8",
          "InitG-г дуудаагүй эсвэл MakeG-ийн дуудлагын тоо U биш."
         ],
         [
          "9",
          "Дамжуулах граф энгийн биш."
         ],
         [
          "10",
          "Сэргээсэн N буруу."
         ],
         [
          "11",
          "Сэргээсэн M буруу."
         ],
         [
          "12",
          "MakeMap-ийн үзүүрийн дугаар буруу эсвэл хоёр үзүүр нь ижил."
         ],
         [
          "13",
          "Өгсөн нислэгийн шугам эх зурагт байхгүй."
         ],
         [
          "14",
          "Шугамыг аль нэг чиглэлээр өмнө нь өгсөн."
         ],
         [
          "15",
          "InitMap-г хоёр удаа дуудсан."
         ],
         [
          "16",
          "InitMap-аас өмнө MakeMap-г дуудсан."
         ],
         [
          "17",
          "InitMap-г дуудаагүй эсвэл MakeMap-ийн дуудлагын тоо M биш."
         ]
        ]
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогч: Шого Мүрай (村井翔悟). Японы мэдээлэл зүйн олимпиадын хороо • JOI 2017/2018, хаврын бэлтгэл, 3-р өдөр. Erdene Club нөхцөлийг Монгол хэлээр хөрвүүлж, Англи хэлээр вебд тохируулан найруулж, жишээг дуудлагын хүснэгтээр үзүүлэв. Эдгээр хувилбар CC BY-SA 4.0 лицензтэй."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны эх",
          "url": "https://www2.ioi-jp.org/camp/2018/2018-sp-tasks/day3/airline-en.pdf"
         },
         {
          "label": "JOI-ийн лицензийн журам",
          "url": "https://www2.ioi-jp.org/joi/task_license.html"
         },
         {
          "label": "CC BY-SA 4.0",
          "url": "https://creativecommons.org/licenses/by-sa/4.0/"
         },
         {
          "label": "Бодолт илгээх",
          "url": "https://oj.uz/problem/view/JOI18_airline"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Airline Route Map",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "The kingdom has $N$ islands numbered from $0$ to $N-1$. Its $M$ bidirectional airline routes are pairs $A_i,B_i$. Alice must communicate this complete route map, including its original island IDs, to Bob."
         },
         {
          "type": "p",
          "text": "Alice may transmit any simple undirected graph $G$ with $V$ vertices and $U$ edges. The channel applies a permutation to the vertex IDs and then reorders the edges. Bob receives only $V$, $U$, and the resulting edge list. On oj.uz, the two endpoints within an edge may also be swapped."
         },
         {
          "type": "p",
          "text": "Bob must reconstruct the original labeled route map correctly for any relabeling. Use as few vertices $V$ as possible in the transmitted graph."
         }
        ]
       },
       {
        "title": "Alice: build the transmitted graph",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Alice(int N, int M, int A[], int B[]);"
         },
         {
          "type": "p",
          "text": "Include `Alicelib.h` in `Alice.cpp`. The grader calls the function once per test. $N$ and $M$ specify the original map; both endpoint arrays have length $M$."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void InitG(int V, int U);\nvoid MakeG(int pos, int C, int D);"
         },
         {
          "type": "p",
          "text": "Call `InitG(V,U)` exactly once first, with $1\\le V\\le1500$ and $0\\le U\\le V(V-1)/2$. Then call `MakeG(pos,C,D)` exactly once for each position from $0$ through $U-1$. Endpoints must satisfy $0\\le C,D<V$ and $C\\ne D$. No unordered pair may be repeated."
         }
        ]
       },
       {
        "title": "Bob: recover the original map",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Bob(int V, int U, int C[], int D[]);"
         },
         {
          "type": "p",
          "text": "Include `Boblib.h` in `Bob.cpp`. The grader calls the function once per test. The arrays $C,D$ have length $U$ and describe the received graph."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void InitMap(int N, int M);\nvoid MakeMap(int A, int B);"
         },
         {
          "type": "p",
          "text": "Call `InitMap(N,M)` once with the true island and route counts. Then call `MakeMap(A,B)` exactly $M$ times. Each original route must be reported exactly once, in either orientation; $0\\le A,B<N$ and $A\\ne B$."
         },
         {
          "type": "p",
          "text": "The real grader executes the roles as separate processes, so globals cannot pass data between them. Declare helpers and globals static to avoid linker conflicts in the original grader. Neither program may use standard input, standard output, or other files. Debug messages may go to standard error."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le N\\le1000$ and $0\\le M\\le N(N-1)/2$. Each endpoint is in $[0,N-1]$; the route list contains no loops or repeated unordered pairs."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional condition"
          ],
          "rows": [
           [
            "1",
            "22",
            "$N\\le10$"
           ],
           [
            "2",
            "15",
            "$N\\le40$"
           ],
           [
            "3",
            "63",
            "None."
           ]
          ]
         },
         {
          "type": "p",
          "text": "Subtasks 1 and 2 award full credit if every test is correct. If every test in subtask 3 is correct, let $d$ be the maximum $V-N$ over its tests and score it as follows."
         },
         {
          "type": "table",
          "headers": [
           "Maximum difference $d$",
           "Score"
          ],
          "rows": [
           [
            "$101\\le d$",
            "0"
           ],
           [
            "$21\\le d\\le100$",
            "$13+\\lfloor(100-d)/4\\rfloor$"
           ],
           [
            "$13\\le d\\le20$",
            "$33+3(20-d)$"
           ],
           [
            "$d\\le12$",
            "63"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: grader API calls",
        "blocks": [
         {
          "type": "p",
          "text": "The official example has $4$ islands and routes connecting island $0$ to $1$, $2$, and $3$. Alice sends that graph unchanged, and the channel renames its center to $2$. This illustrates one valid trace for this test, not an encoding that works on arbitrary maps."
         },
         {
          "type": "table",
          "headers": [
           "Executing side",
           "Event",
           "Call / value"
          ],
          "rows": [
           [
            "program",
            "call",
            "Alice(4, 3, [0,0,0], [1,2,3])"
           ],
           [
            "grader",
            "call",
            "InitG(4,3)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeG(0,0,1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeG(1,0,2)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeG(2,0,3)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ],
           [
            "program",
            "call",
            "Bob(4, 3, [2,2,2], [3,0,1])"
           ],
           [
            "grader",
            "call",
            "InitMap(4,3)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeMap(0,1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeMap(0,2)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "MakeMap(0,3)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The sample grader reads $N,M$ and then $M$ lines of endpoint pairs $A_i,B_i$. On success it prints `Accepted.` and the value of $V$; otherwise it reports one failure as `Wrong Answer [code]`. It runs in a single process. Use the corrected files available from the organizer’s index."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "g++ -std=c++14 -O2 -o grader grader.cpp Alice.cpp Bob.cpp"
         },
         {
          "type": "code",
          "language": "Input",
          "text": "5 7\n0 1\n0 2\n1 3\n1 4\n3 4\n2 3\n2 4"
         }
        ]
       },
       {
        "title": "Grader error codes",
        "blocks": [
         {
          "type": "table",
          "headers": [
           "Code",
           "Condition"
          ],
          "rows": [
           [
            "1",
            "V is out of range."
           ],
           [
            "2",
            "U is out of range."
           ],
           [
            "3",
            "The position passed to MakeG is out of range."
           ],
           [
            "4",
            "MakeG reuses an edge position."
           ],
           [
            "5",
            "A MakeG endpoint is out of range, or its endpoints coincide."
           ],
           [
            "6",
            "InitG is called twice."
           ],
           [
            "7",
            "MakeG is called before InitG."
           ],
           [
            "8",
            "InitG is missing or the total number of MakeG calls is not U."
           ],
           [
            "9",
            "The encoded graph is not simple."
           ],
           [
            "10",
            "The recovered N is wrong."
           ],
           [
            "11",
            "The recovered M is wrong."
           ],
           [
            "12",
            "A MakeMap endpoint is out of range, or its endpoints coincide."
           ],
           [
            "13",
            "The reported route does not exist."
           ],
           [
            "14",
            "A route has already been reported, in either orientation."
           ],
           [
            "15",
            "InitMap is called twice."
           ],
           [
            "16",
            "MakeMap is called before InitMap."
           ],
           [
            "17",
            "InitMap is missing or the total number of MakeMap calls is not M."
           ]
          ]
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Proposed by Shogo Murai (村井翔悟). Japanese Olympiad in Informatics committee, JOI 2017/2018 spring training camp, day 3. Erdene Club translated the text into Mongolian, adapted the English presentation, and reformatted the example as a call trace. Both versions are licensed under CC BY-SA 4.0."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official statement",
            "url": "https://www2.ioi-jp.org/camp/2018/2018-sp-tasks/day3/airline-en.pdf"
           },
           {
            "label": "JOI licensing policy",
            "url": "https://www2.ioi-jp.org/joi/task_license.html"
           },
           {
            "label": "CC BY-SA 4.0",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/"
           },
           {
            "label": "Submit to external judge",
            "url": "https://oj.uz/problem/view/JOI18_airline"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www2.ioi-jp.org/camp/2018/2018-sp-tasks/day3/airline-en.pdf",
    "sourceSha256": "1aa0ccfd376845be42bd6676f261ea5790690b0dd860effc5fd6b055930db37f",
    "rightsBasis": "licensed",
    "rightsReference": "https://www2.ioi-jp.org/joi/task_license.html",
    "license": "CC BY-SA 4.0",
    "attribution": "Shogo Murai and Japanese Olympiad in Informatics committee, JOI 2017/2018 spring training camp, day 3",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "JOI18_airline",
   "tags": [
    "communication",
    "interactive",
    "graphs",
    "usaco guide",
    "constructive algorithms"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "JOI18_airline",
   "airline",
   "JOISC18_airline",
   "Airline Map"
  ],
  "stage": "Application",
  "reason": "Орой, ирмэгийн дугаарыг хольдог холбоогоор нислэгийн графыг алдагдалгүй дамжуулна.",
  "reasonEn": "Send an airline graph through a channel that shuffles vertex and edge numbering, then reconstruct the original map.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI22_cards",
   "title": "Magic Cards",
   "url": "https://qoj.ac/contest/1336/problem/6206",
   "rating": 2300,
   "statement": {
    "id": "statement-ioi22-cards",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Шидэт картууд",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Илбэчин Пак Дэнгклек, туслах Пак Ганеш хоёр картын илбэ үзүүлнэ. $1$-ээс $N$ хүртэл дугаарласан картаас үзэгч ялгаатай $K$ картыг сонгоод туслахад өгнө. Туслах картуудыг хараад нэгийг нь авч үлдэж, бусад $K-1$ картыг өөрийн сонгосон дарааллаар ширээн дээр тавина."
       },
       {
        "type": "p",
        "text": "Илбэчин ширээн дээрх картууд болон тэдгээрийн дарааллыг л харж, аль картыг тавиагүйг зөв тогтоох ёстой. Хоёр тал урьдчилан аргаа тохирч болно, харин илбэ эхэлсний дараа өөр сувгаар мэдээлэл солилцохгүй. Ижил $N,K$-тэй илбийг $Q$ удаа үзүүлнэ. Аль ч сонголтод ажиллах аргыг хоёр талд хэрэгжүүл."
       }
      ]
     },
     {
      "title": "Эхний ажиллуулалт: туслах",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void init_assistant(int N, int K);\nstd::vector<int> choose_cards(std::vector<int> cards);"
       },
       {
        "type": "p",
        "text": "Шалгагч `init_assistant(N, K)`-ийг нэг удаа дуудаж нийт картын тоо $N$, үзэгчийн сонгох картын тоо $K$-г өгнө. Дараа нь илбэ бүрт `choose_cards`-ийг нэг удаа дуудна. Оролтын `cards` нь үзэгчийн сонгосон ялгаатай $K$ дугаар бөгөөд өсөхөөр эрэмбэлэгдсэн байна."
       },
       {
        "type": "p",
        "text": "Ширээн дээр тавих дарааллаар нь $K-1$ картыг буцаа. Буцаасан дугаарууд давхардахгүй, бүгд оролтын `cards`-д байна. Шалгагч буцаасан дараалал бүрийг хадгална."
       }
      ]
     },
     {
      "title": "Хоёр дахь ажиллуулалт: илбэчин",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void init_magician(int N, int K);\nint find_discarded_card(std::vector<int> cards);"
       },
       {
        "type": "p",
        "text": "Шалгагч `init_magician(N, K)`-ийг нэг удаа дуудаж, туслахтай ижил $N,K$ өгнө. Дараа нь `find_discarded_card`-ийг $Q$ удаа дуудна. Дуудлага бүрт ширээн дээрх $K-1$ картын дугаарыг туслахын тавьсан дарааллаар өгнө. Ширээн дээр тавиагүй картын дугаарыг буцаа."
       },
       {
        "type": "p",
        "text": "Шалгагч эхний ажиллуулалтын $Q$ үр дүнг хоёр дахь ажиллуулалтад санамсаргүй дарааллаар өгнө. Эхний ажиллуулалтын глобал, статик хувьсагчдын утга хоёр дахь ажиллуулалтад хадгалагдахгүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба дэд бодлого",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\leq K\\leq 8$, $K\\leq N\\leq 10\\,000$, $1\\leq Q\\leq 50\\,000$. Туслахад өгөх бүх картын дугаар $1$-ээс $N$ хүртэл байна. Нэг удаагийн сонголтод картын дугаар давхардахгүй."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "5",
          "$N\\leq 3$, $K=2$"
         ],
         [
          "2",
          "11",
          "$N\\leq 5$, $K=3$"
         ],
         [
          "3",
          "24",
          "$N\\leq 12$, $K=6$"
         ],
         [
          "4",
          "60",
          "$K=8$"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлага",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний ажиллуулалтад туслах эхний сонголтоос $1$, дараагийн сонголтоос $3$ дугаартай картыг ширээн дээр тавиагүй. `void` нь утга буцаадаггүй дуудлага."
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Дуудлага буюу утга"
        ],
        "rows": [
         [
          "grader",
          "call",
          "init_assistant(5, 3)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "choose_cards([1,2,3])"
         ],
         [
          "grader",
          "return",
          "[3,2]"
         ],
         [
          "grader",
          "call",
          "choose_cards([1,3,4])"
         ],
         [
          "grader",
          "return",
          "[1,4]"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Хоёр дахь ажиллуулалтад илбэчин дээрх хоёр дарааллыг урвуу эрэмбээр хүлээн авч, орхигдсон картуудыг олно."
       },
       {
        "type": "table",
        "headers": [
         "Тал",
         "Үйлдэл",
         "Дуудлага буюу утга"
        ],
        "rows": [
         [
          "grader",
          "call",
          "init_magician(5, 3)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "find_discarded_card([1,4])"
         ],
         [
          "grader",
          "return",
          "3"
         ],
         [
          "grader",
          "call",
          "find_discarded_card([3,2])"
         ],
         [
          "grader",
          "return",
          "1"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрөнд $N$, $K$, $Q$ байна. Дараагийн $Q$ мөр тус бүрд үзэгчийн сонгосон $K$ картын дугаарыг өсөх дарааллаар өгнө."
       },
       {
        "type": "p",
        "text": "Жишээ шалгагч илбэ бүрийн хариуг оролтын дарааллаар хэвлэнэ. Зөв бол `Accepted: chosen_cards = <chosen_cards>; discarded_card = <discarded_card>` гэж хэвлэнэ. Эхний талбарт туслахын буцаасан дараалал, хоёр дахь талбарт илбэчний буцаасан картын дугаар орно."
       },
       {
        "type": "p",
        "text": "Буруу бол `Wrong Answer: <MSG>` гэж хэвлэнэ. Шалтгаан нь `invalid number of chosen cards` (картын тоо буруу), `invalid chosen card number` (зөвшөөрөгдөөгүй дугаар), `duplicated chosen cards` (давхардсан дугаар), эсвэл `wrong discarded card` (орхигдсон картыг буруу таасан) байна."
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "IOI 2022-ийн дадлагын бодлого. IOI 2022-ийн зохион байгуулагч бодлогыг CC BY лицензээр нийтэлсэн. Erdene Club англи нөхцөлийг вебд зориулан найруулж, монгол хэл рүү орчуулан, жишээг функцийн дуудлагын хүснэгтээр үзүүлэв."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi2022.id/data/practice/cards-en_ISC.pdf"
         },
         {
          "label": "IOI 2022 архив ба лиценз",
          "url": "https://ioi2022.id/tasks/"
         },
         {
          "label": "QOJ шүүгч",
          "url": "https://qoj.ac/contest/1336/problem/6206"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Magic Cards",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Magician Pak Dengklek and assistant Pak Ganesh use a deck numbered from $1$ through $N$. A spectator hands the assistant $K$ distinct cards. The assistant looks at the cards, sets one aside, and places the other $K-1$ cards on the table in an order of the assistant’s choice."
         },
         {
          "type": "p",
          "text": "The magician sees only the displayed cards and their order and must identify the missing card. The pair may agree on a strategy beforehand, but they have no other channel once the trick begins. The trick is performed $Q$ times with the same $N$ and $K$. Implement a strategy for both roles that works for every selection."
         }
        ]
       },
       {
        "title": "First run: assistant",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void init_assistant(int N, int K);\nstd::vector<int> choose_cards(std::vector<int> cards);"
         },
         {
          "type": "p",
          "text": "The grader first calls `init_assistant(N, K)` once with the deck size and selection size. It then calls `choose_cards` once per play. The argument `cards` contains the spectator’s $K$ distinct card numbers, sorted increasingly."
         },
         {
          "type": "p",
          "text": "Return the $K-1$ card numbers to be displayed, in display order. Each number must come from `cards`, and no number may appear twice. The grader records each returned sequence."
         }
        ]
       },
       {
        "title": "Second run: magician",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void init_magician(int N, int K);\nint find_discarded_card(std::vector<int> cards);"
         },
         {
          "type": "p",
          "text": "The grader first calls `init_magician(N, K)` once with the same two sizes as in the first run. The grader makes $Q$ calls to `find_discarded_card`. Each argument contains the $K-1$ displayed card numbers in the order chosen by the assistant. Return the number of the missing card."
         },
         {
          "type": "p",
          "text": "The grader passes all $Q$ recorded sequences to the second run in random order. Static or global variables written during the first run are not available in the second."
         }
        ]
       },
       {
        "title": "Constraints and subtasks",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\leq K\\leq 8$, $K\\leq N\\leq 10\\,000$, and $1\\leq Q\\leq 50\\,000$. The assistant always receives distinct card numbers between $1$ and $N$."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional condition"
          ],
          "rows": [
           [
            "1",
            "5",
            "$N\\leq 3$, $K=2$"
           ],
           [
            "2",
            "11",
            "$N\\leq 5$, $K=3$"
           ],
           [
            "3",
            "24",
            "$N\\leq 12$, $K=6$"
           ],
           [
            "4",
            "60",
            "$K=8$"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "In the first run, the assistant omits card $1$ from the first selection and card $3$ from the second. A `void` return carries no value."
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "grader",
            "call",
            "init_assistant(5, 3)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "choose_cards([1,2,3])"
           ],
           [
            "grader",
            "return",
            "[3,2]"
           ],
           [
            "grader",
            "call",
            "choose_cards([1,3,4])"
           ],
           [
            "grader",
            "return",
            "[1,4]"
           ]
          ]
         },
         {
          "type": "p",
          "text": "In the second run, the two sequences arrive in the opposite order. The magician recovers the omitted card in each case."
         },
         {
          "type": "table",
          "headers": [
           "Actor",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "grader",
            "call",
            "init_magician(5, 3)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "find_discarded_card([1,4])"
           ],
           [
            "grader",
            "return",
            "3"
           ],
           [
            "grader",
            "call",
            "find_discarded_card([3,2])"
           ],
           [
            "grader",
            "return",
            "1"
           ]
          ]
         }
        ]
       },
       {
        "title": "Sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line contains $N$, $K$, and $Q$. Then follow $Q$ lines, each containing the spectator’s $K$ card numbers in increasing order."
         },
         {
          "type": "p",
          "text": "The sample grader reports the outcome of each play in input order. For success, the format is `Accepted: chosen_cards = <chosen_cards>; discarded_card = <discarded_card>`, with the assistant’s returned sequence in the first field and the magician’s returned card in the second."
         },
         {
          "type": "p",
          "text": "For a failed play, the output is `Wrong Answer: <MSG>`. The message names the problem: `invalid number of chosen cards`, `invalid chosen card number`, `duplicated chosen cards`, or `wrong discarded card`."
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "IOI 2022 practice task. The IOI 2022 organizers publish the task under CC BY. Erdene Club adapted the English wording for the web, translated it into Mongolian, and reformatted the official example as function-call tables."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi2022.id/data/practice/cards-en_ISC.pdf"
           },
           {
            "label": "IOI 2022 archive and license",
            "url": "https://ioi2022.id/tasks/"
           },
           {
            "label": "QOJ judge",
            "url": "https://qoj.ac/contest/1336/problem/6206"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi2022.id/data/practice/cards-en_ISC.pdf",
    "sourceSha256": "66a262e9748cc4e0914f130aa59b57907159828f4d7c6584d3084aad7f35209a",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi2022.id/tasks/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI22_cards",
   "tags": [
    "communication",
    "interactive",
    "usaco guide",
    "constructive algorithms"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI22_cards",
   "cards",
   "6206",
   "qoj-6206",
   "25434"
  ],
  "stage": "Application",
  "reason": "Туслахын сонгон, эрэмбэлж үзүүлсэн картуудаар илбэчин үлдсэн картыг тогтооно.",
  "reasonEn": "The magician must identify the withheld card from the cards the assistant chooses to show and their order.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI17_prize",
   "title": "The Big Prize",
   "url": "https://oj.uz/problem/view/IOI17_prize",
   "rating": 2400,
   "statement": {
    "id": "statement-ioi17-prize",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Хамгийн том шагнал",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Тоглоомын сүүлийн шатанд зүүнээс баруун тийш $0$-ээс $n-1$ хүртэл дугаарласан $n$ битүү хайрцаг байна. Хайрцаг бүр нэг шагналтай. Шагналын $v$ төрөл бий ($v\\ge2$). Төрлийн дугаар бага байх тусам шагнал илүү үнэтэй. $1$-р төрөл нь алмаз бөгөөд яг нэг хайрцагт бий. Хамгийн хямд шагнал нь $v$-р төрлийн иштэй чихэр."
       },
       {
        "type": "p",
        "text": "$2\\le t\\le v$ байх $t$ бүрийн хувьд $t-1$-р төрлийн шагналтай $k$ хайрцаг байвал $t$-р төрлийн шагналтай хайрцгийн тоо $k^2$-аас хатуу их байна. Аль болох цөөн асуулт асууж, алмазтай хайрцгийн дугаарыг ол."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функц",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int find_best(int n);"
       },
       {
        "type": "p",
        "text": "Шалгагч энэ функцийг нэг удаа дуудаж, хайрцгийн тоо $n$-ийг өгнө. $1$-р төрлийн шагналтай цорын ганц хайрцгийн $d$ дугаарыг буцаана ($0\\le d<n$)."
       }
      ]
     },
     {
      "title": "Асуулт",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "std::vector<int> ask(int i);"
       },
       {
        "type": "p",
        "text": "$0\\le i<n$ байх хайрцгийн дугаар сонгоно. Шалгагч хоёр бүхэл тоо буцаана. Эхнийх нь $i$ хайрцгийн зүүн талд, хоёр дахь нь баруун талд нь түүнээс хатуу илүү үнэтэй шагналтай хайрцгийн тоо. $i$ хайрцаг өөрөө болон түүнтэй ижил төрлийн шагналууд тоологдохгүй."
       },
       {
        "type": "p",
        "text": "Жишээ нь, найман хайрцагтай үед ask(2) дуудлагад $[1,2]$ ирвэл $0,1$ дугаартай хайрцгаас яг нэг, $3$-аас $7$ хүртэлх хайрцгаас яг хоёр нь $2$-р хайрцгийнхаас илүү үнэтэй шагналтай гэсэн үг."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$3\\le n\\le200\\,000$. Хайрцаг бүрийн шагналын төрөл $[1,v]$ завсарт байх ба төрөл тус бүрийн тоо дээрх дүрмийг хангана."
       },
       {
        "type": "p",
        "text": "Албан ёсны шалгагч зарим тестэд хариултаа таны асуултад тохируулан өөрчилж болно. Өөрөөр хэлбэл шагналуудын дарааллыг урьдчилан нэг мөр тогтоох албагүй. Гэхдээ хариулт бүрийн дараа, өгсөн бүх хариултад нийцэх дор хаяж нэг боломжит дараалал үлдэнэ."
       },
       {
        "type": "p",
        "text": "Дэд бодлого 1 (20 оноо): $v=2$. Нэг алмаз, $n-1$ иштэй чихэр байна. ask функцийг хамгийн ихдээ $10\\,000$ удаа дуудаж болно. Дэд бодлого 2 (80 оноо): байрлалд нэмэлт хязгаарлалтгүй. Энэ дэд бодлогын бүх тестээс ask дуудлагын хамгийн их тоог $q$ гэвэл оноог хүснэгтээр олно."
       },
       {
        "type": "table",
        "headers": [
         "Асуултын тоо",
         "Дэд бодлого 2-ын оноо"
        ],
        "rows": [
         [
          "$q>10\\,000$",
          "0 (Wrong Answer)"
         ],
         [
          "$6000<q\\le10\\,000$",
          "70"
         ],
         [
          "$5000<q\\le6000$",
          "$80-\\frac{q-5000}{100}$"
         ],
         [
          "$q\\le5000$",
          "80"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлага",
      "blocks": [
       {
        "type": "p",
        "text": "Жишээнд $0$-ээс $7$ хүртэлх хайрцгийн шагналын төрлүүд дарааллаараа $[3,2,3,1,3,3,2,3]$."
       },
       {
        "type": "p",
        "text": "Албан ёсны жишээнд хайрцаг бүрийг асуухад ирэх хариуг үзүүлсэн. Доорх хүснэгтэд тэдгээрийг дугаарын дарааллаар орууллаа. Бүх хайрцгийг асуух албагүй. Зөв буцаах утга нь 3."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "find_best(8)"
         ],
         [
          "grader",
          "call",
          "ask(0)"
         ],
         [
          "grader",
          "return",
          "[0,3]"
         ],
         [
          "grader",
          "call",
          "ask(1)"
         ],
         [
          "grader",
          "return",
          "[0,1]"
         ],
         [
          "grader",
          "call",
          "ask(2)"
         ],
         [
          "grader",
          "return",
          "[1,2]"
         ],
         [
          "grader",
          "call",
          "ask(3)"
         ],
         [
          "grader",
          "return",
          "[0,0]"
         ],
         [
          "grader",
          "call",
          "ask(4)"
         ],
         [
          "grader",
          "return",
          "[2,1]"
         ],
         [
          "grader",
          "call",
          "ask(5)"
         ],
         [
          "grader",
          "return",
          "[2,1]"
         ],
         [
          "grader",
          "call",
          "ask(6)"
         ],
         [
          "grader",
          "return",
          "[1,0]"
         ],
         [
          "grader",
          "call",
          "ask(7)"
         ],
         [
          "grader",
          "return",
          "[3,0]"
         ],
         [
          "program",
          "return",
          "3"
         ]
        ]
       },
       {
        "type": "p",
        "text": "ask(2) дуудлагын хувьд 2-р хайрцгаас илүү үнэтэй шагнал зүүн талд нь 1-р хайрцагт, баруун талд нь 3, 6-р хайрцагт байна."
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Жишээ шалгагч шагналын төрлийн тогтмол дарааллыг ашиглана. Оролтын эхний мөрд $n$, хоёр дахь мөрд шагналын төрлүүд болох $p[0],\\ldots,p[n-1]$ өгөгдөнө. Шалгагч find_best-ийн буцаасан утга, ask дуудлагын тоог хэвлэнэ. Энэ оролт нь илгээх програмын интерфэйс биш."
       },
       {
        "type": "p",
        "text": "Дээрх найман дуудлагыг oj.uz-ийн C++ жишээ багцаар шалгахад дараах гаралт гарна. Өөр зөв хэрэгжүүлэлт цөөн асуулт ашиглаж болно."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "8\n3 2 3 1 3 3 2 3\n"
       },
       {
        "type": "code",
        "language": "Output",
        "text": "3\nQuery count: 8\n"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "The Big Prize, IOI 2017-ийн хоёр дахь өдөр. Зохиогч: Hamed Valizadeh (Иран). Архивт CC BY 3.0 лицензээр нийтэлсэн. Erdene Club Монгол, Англи нөхцөлийг вебд зориулан найруулж, Razieh Karamzadeh-ийн эх зургийг хүснэгтээр орлуулсан."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi17/contest/day2/prize.pdf"
         },
         {
          "label": "Архив дахь монгол нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi17/contest/day2/prize/prize-MNG.pdf"
         },
         {
          "label": "Тэмцээний архив ба зохиогч",
          "url": "https://ioi.te.lv/locations/ioi17/contest/"
         },
         {
          "label": "CC BY 3.0 лиценз",
          "url": "https://creativecommons.org/licenses/by/3.0/"
         },
         {
          "label": "oj.uz дээр илгээх",
          "url": "https://oj.uz/problem/view/IOI17_prize"
         },
         {
          "label": "oj.uz-ийн жишээ шалгагчийн багц",
          "url": "https://static.oj.uz/problem/14f563ac3edb4bf4ef7909ad889986/attachment/9d42f2577522ef06149a6f4cbbcfc10156e93729635c82e5d73d28ace9ceef45/public.zip"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "The Big Prize",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "In the final round of a game show, you face a row of $n$ closed boxes numbered from $0$ to $n-1$ from left to right. Each contains one prize. Prize types are numbered $1$ to $v$ ($v\\ge2$), with a smaller type number meaning a greater value. Type $1$ is a diamond, and exactly one box contains it. Type $v$ is a lollipop, the least valuable prize."
         },
         {
          "type": "p",
          "text": "For each $2\\le t\\le v$, if $k$ boxes contain a type $t-1$ prize, strictly more than $k^2$ boxes contain a type $t$ prize. Find the diamond's box while asking as few questions as possible."
         }
        ]
       },
       {
        "title": "Your function",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int find_best(int n);"
         },
         {
          "type": "p",
          "text": "The grader calls this function once, passing the number of boxes $n$. Return the unique index $d$ with $0\\le d<n$ whose box contains a type $1$ prize."
         }
        ]
       },
       {
        "title": "Queries",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "std::vector<int> ask(int i);"
         },
         {
          "type": "p",
          "text": "Choose an index $0\\le i<n$. The grader returns two integers. The first counts prizes strictly more valuable than the one in box $i$ among boxes to its left. The second counts such prizes to its right. Neither count includes box $i$ or prizes of the same type."
         },
         {
          "type": "p",
          "text": "For example, with eight boxes, a reply $[1,2]$ to ask(2) means exactly one of boxes $0,1$ and exactly two of boxes $3$ through $7$ hold prizes more valuable than the one in box $2$."
         }
        ]
       },
       {
        "title": "Limits and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$3\\le n\\le200\\,000$. Every prize has a type in $[1,v]$ and the type counts obey the rules above."
         },
         {
          "type": "p",
          "text": "The official grader can be adaptive: it may answer based on your queries rather than using one fixed sequence of prizes. After every reply, at least one valid arrangement must agree with all replies given so far."
         },
         {
          "type": "p",
          "text": "Subtask 1 (20 points): $v=2$, with one diamond and $n-1$ lollipops. At most $10\\,000$ calls to ask are allowed. Subtask 2 (80 points): no extra limits on the arrangement. Its score depends on $q$, the largest number of ask calls on any test in this subtask."
         },
         {
          "type": "table",
          "headers": [
           "Number of queries",
           "Points for subtask 2"
          ],
          "rows": [
           [
            "$q>10\\,000$",
            "0 (Wrong Answer)"
           ],
           [
            "$6000<q\\le10\\,000$",
            "70"
           ],
           [
            "$5000<q\\le6000$",
            "$80-\\frac{q-5000}{100}$"
           ],
           [
            "$q\\le5000$",
            "80"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "In this sample, boxes $0$ through $7$ contain prize types $[3,2,3,1,3,3,2,3]$, in that order."
         },
         {
          "type": "p",
          "text": "The official sample lists the result for querying each box. The calls below show those replies in index order; you need not ask about every box. The correct return value is 3."
         },
         {
          "type": "table",
          "headers": [
           "Function owner",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "program",
            "call",
            "find_best(8)"
           ],
           [
            "grader",
            "call",
            "ask(0)"
           ],
           [
            "grader",
            "return",
            "[0,3]"
           ],
           [
            "grader",
            "call",
            "ask(1)"
           ],
           [
            "grader",
            "return",
            "[0,1]"
           ],
           [
            "grader",
            "call",
            "ask(2)"
           ],
           [
            "grader",
            "return",
            "[1,2]"
           ],
           [
            "grader",
            "call",
            "ask(3)"
           ],
           [
            "grader",
            "return",
            "[0,0]"
           ],
           [
            "grader",
            "call",
            "ask(4)"
           ],
           [
            "grader",
            "return",
            "[2,1]"
           ],
           [
            "grader",
            "call",
            "ask(5)"
           ],
           [
            "grader",
            "return",
            "[2,1]"
           ],
           [
            "grader",
            "call",
            "ask(6)"
           ],
           [
            "grader",
            "return",
            "[1,0]"
           ],
           [
            "grader",
            "call",
            "ask(7)"
           ],
           [
            "grader",
            "return",
            "[3,0]"
           ],
           [
            "program",
            "return",
            "3"
           ]
          ]
         },
         {
          "type": "p",
          "text": "For ask(2), the more valuable prizes are in box 1 to its left and boxes 3 and 6 to its right."
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The local sample grader uses a fixed arrangement of prizes. The first line of its input contains $n$. The second contains $p[0],\\ldots,p[n-1]$, the prize types in order. The grader reports the return value of find_best and the number of queries. This local input is not part of the submission interface."
         },
         {
          "type": "p",
          "text": "With this input, the eight-query trace above gives the following result in the oj.uz C++ sample package. Other valid implementations may use fewer queries."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "8\n3 2 3 1 3 3 2 3\n"
         },
         {
          "type": "code",
          "language": "Output",
          "text": "3\nQuery count: 8\n"
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "The Big Prize, IOI 2017 Day 2. Author: Hamed Valizadeh (Iran). The archive releases the task under CC BY 3.0. The Erdene Club edition adapts the English and Mongolian text and replaces the illustration with a table; the original illustrations are by Razieh Karamzadeh."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi.te.lv/locations/ioi17/contest/day2/prize.pdf"
           },
           {
            "label": "Archived Mongolian statement",
            "url": "https://ioi.te.lv/locations/ioi17/contest/day2/prize/prize-MNG.pdf"
           },
           {
            "label": "Contest archive and attribution",
            "url": "https://ioi.te.lv/locations/ioi17/contest/"
           },
           {
            "label": "CC BY 3.0 license",
            "url": "https://creativecommons.org/licenses/by/3.0/"
           },
           {
            "label": "Submit on oj.uz",
            "url": "https://oj.uz/problem/view/IOI17_prize"
           },
           {
            "label": "oj.uz sample grader package",
            "url": "https://static.oj.uz/problem/14f563ac3edb4bf4ef7909ad889986/attachment/9d42f2577522ef06149a6f4cbbcfc10156e93729635c82e5d73d28ace9ceef45/public.zip"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi17/contest/day2/prize.pdf",
    "sourceSha256": "ec73b8d575ab34a4051030523a616e7898d4e5038dd43e560da8e4b7da8b7974",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi17/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI17_prize",
   "tags": [
    "interactive",
    "binary search",
    "divide and conquer",
    "usaco guide"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI17_prize",
   "prize",
   "ioi17p4"
  ],
  "stage": "Application",
  "reason": "Сонгосон хайрцгийн хоёр талд түүнээс илүү үнэтэй хэдэн шагнал байгааг асууж, хамгийн үнэтэй шагналыг олно.",
  "reasonEn": "Locate the most valuable prize using queries that count better prizes to either side of a selected box.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI16_messy",
   "title": "Unscrambling a Messy Bug",
   "url": "https://oj.uz/problem/view/IOI16_messy",
   "rating": 2400,
   "statement": {
    "id": "statement-ioi16-messy",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Алдаа илрүүлэх",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Эхэндээ хоосон олонлогт $n$ битээр дүрсэлсэн сөрөг бус бүхэл тоонууд хадгална. $n$ нь хоёрын зэрэг. Хадгалсан тоо бүрийн битүүдийн байрлалыг `compile_set()` функц нууц $p$ сэлгэмлийн дагуу ижил аргаар сольдог."
       },
       {
        "type": "p",
        "text": "$p_0,\\ldots,p_{n-1}$ нь $0$-ээс $n-1$ хүртэлх индексүүдийн сэлгэмэл. Тооны битүүдийг ахлах битоос нь эхлэн $a_0,\\ldots,a_{n-1}$ гэж тэмдэглэвэл өөрчлөлтийн дараа $i$ байрлалд $a_{p_i}$ орно. Бүх байрлал хэвээр үлдэх сэлгэмэл ч байж болно."
       },
       {
        "type": "p",
        "text": "Жишээ нь $n=4$, $p=[2,1,3,0]$ үед `0000`, `1100`, `0111` нь харгалзан `0000`, `0101`, `1110` болно. Өөрийн сонгосон тоонуудыг оруулж, байрлалыг нь солиулаад, аль тоо олонлогт байгааг шалгах замаар $p$-г ол."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функц",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "#include \"messy.h\"\n\nstd::vector<int> restore_permutation(int n, int w, int r);"
       },
       {
        "type": "p",
        "text": "$n$ нь битийн тоо буюу сэлгэмлийн урт. $w$ нь нэмэх дуудлагын дээд тоо, $r$ нь шалгах дуудлагын дээд тоо. Шалгагч таны функцийг дуудахаасаа өмнө $p$-г тогтооно. Функц нь олсон $p$ сэлгэмлийг буцаана."
       },
       {
        "type": "p",
        "text": "C хэлээр бичвэл доорх гарын үсгийг ашиглан `result[i]`-д $p_i$-г онооно."
       },
       {
        "type": "code",
        "language": "c",
        "text": "#include \"messy_c.h\"\n\nvoid restore_permutation(int n, int w, int r, int* result);"
       }
      ]
     },
     {
      "title": "Шалгагчийн функцүүд",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void add_element(std::string x);\nvoid compile_set();\nbool check_element(std::string x);"
       },
       {
        "type": "p",
        "text": "`add_element(x)` нь `x`-ээр дүрсэлсэн тоог олонлогт нэмнэ. Давтан нэмэхэд олонлог өөрчлөгдөхгүй ч дуудлагад тооцно. Энэ функцийг хамгийн ихдээ $w$ удаа, зөвхөн `compile_set()`-ээс өмнө дуудна."
       },
       {
        "type": "p",
        "text": "`compile_set()`-ийг яг нэг удаа дуудна. Энэ дуудлага олонлогийн бүх тоонд $p$ сэлгэмлийг хэрэглэнэ. Дараа нь `check_element(x)`-ийг хамгийн ихдээ $r$ удаа дуудаж болно. Энэ нь өөрчлөгдсөн олонлогт `x` байвал `true`, үгүй бол `false` буцаана."
       },
       {
        "type": "p",
        "text": "`x` үргэлж `0`, `1` тэмдэгтээс бүрдсэн $n$ урттай мөр; зүүн талын эхний тэмдэгт ахлах битийг илэрхийлнэ. Дуудлагын дараалал, тоо эсвэл аргументийн шаардлагыг зөрчвөл Wrong Answer авна."
       }
      ]
     },
     {
      "title": "Дэд бодлогууд",
      "blocks": [
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "$n$",
         "$w$",
         "$r$"
        ],
        "rows": [
         [
          "1",
          "20",
          "8",
          "256",
          "256"
         ],
         [
          "2",
          "18",
          "32",
          "320",
          "1024"
         ],
         [
          "3",
          "11",
          "32",
          "1024",
          "320"
         ],
         [
          "4",
          "21",
          "128",
          "1792",
          "1792"
         ],
         [
          "5",
          "30",
          "128",
          "896",
          "896"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Зөвхөн 1-р дэд бодлогод $p_i\\ne i$ байх индекс хамгийн ихдээ хоёр байна. oj.uz дээрх хугацааны хязгаар 2 секунд, санах ойн хязгаар 512 MiB."
       }
      ]
     },
     {
      "title": "Функцийн дуудлагын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд $n=4$ бөгөөд бичих, шалгах төсөв тус бүр 16. Хүснэгтийн `void` тэмдэглэгээ нь дуудлага дууссан боловч буцаах утга байхгүйг заана."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "restore_permutation(4, 16, 16)"
         ],
         [
          "grader",
          "call",
          "add_element(\"0001\")"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "add_element(\"0011\")"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "add_element(\"0100\")"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "compile_set()"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "check_element(\"0001\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"0010\")"
         ],
         [
          "grader",
          "return",
          "true"
         ],
         [
          "grader",
          "call",
          "check_element(\"0100\")"
         ],
         [
          "grader",
          "return",
          "true"
         ],
         [
          "grader",
          "call",
          "check_element(\"1000\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"0011\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"0101\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"1001\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"0110\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "grader",
          "call",
          "check_element(\"1010\")"
         ],
         [
          "grader",
          "return",
          "true"
         ],
         [
          "grader",
          "call",
          "check_element(\"1100\")"
         ],
         [
          "grader",
          "return",
          "false"
         ],
         [
          "program",
          "return",
          "[2,1,3,0]"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Эдгээр асуулгын хариунд таарах цорын ганц сэлгэмэл нь $[2,1,3,0]$."
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Локал шалгагч эхний мөрөөс $n,w,r$-ийг, хоёр дахь мөрөөс сэлгэмлийн $n$ элементийг уншина. Дараа нь таны функцийн буцаасан сэлгэмлийг хэвлэнэ. Эдгээр оролт, гаралт нь зөвхөн локал шалгагчид хамаарна. Илгээх программдаа стандарт оролт, гаралт ашиглахгүй."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4 16 16\n2 1 3 0"
       },
       {
        "type": "code",
        "language": "Output",
        "text": "2 1 3 0"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогч: Shi-Chun Tsai. IOI 2016, хоёрдугаар өдөр, хоёрдугаар бодлого. Эх бодлого CC BY лицензтэй. Erdene Club нөхцөлийг вебд зориулан хоёр хэлээр найруулж, функцийн дуудлагуудыг хүснэгтэд оруулав."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi16/contest/day2/messy.pdf"
         },
         {
          "label": "Архивын монгол орчуулга",
          "url": "https://ioi.te.lv/locations/ioi16/contest/day2/messy/messy-MNG.pdf"
         },
         {
          "label": "Лиценз",
          "url": "https://ioi.te.lv/locations/ioi16/contest/"
         },
         {
          "label": "Зохиогчийн мэдээлэл",
          "url": "https://ioinformatics.org/files/ioi2016solutions.pdf#page=11"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI16_messy"
         },
         {
          "label": "Жишээ шалгагчийн багц",
          "url": "https://static.oj.uz/problem/a14d67988bf0e200243d3289bfc178b4/attachment/db940363000e16aa498b1c8e1054a7eac33108daa7d85eb240f27020c42f685a/grader.zip"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Unscrambling a Messy Bug",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "A collection initially holds no values. It stores non-negative integers represented by exactly $n$ bits, with $n$ a power of two. Calling `compile_set()` rearranges the bit positions in every stored integer using the same hidden permutation $p$."
         },
         {
          "type": "p",
          "text": "The permutation $p_0,\\ldots,p_{n-1}$ uses every index from $0$ through $n-1$ once. Write the original bits as $a_0,\\ldots,a_{n-1}$, starting at the most significant bit. After compilation, the bit at position $i$ is $a_{p_i}$. The identity permutation is allowed."
         },
         {
          "type": "p",
          "text": "With $n=4$ and $p=[2,1,3,0]$, the strings `0000`, `1100`, and `0111` become `0000`, `0101`, and `1110` respectively. Recover $p$ by choosing values to insert before compilation and checking for selected values afterwards."
         }
        ]
       },
       {
        "title": "Entry point",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "#include \"messy.h\"\n\nstd::vector<int> restore_permutation(int n, int w, int r);"
         },
         {
          "type": "p",
          "text": "The parameters are the bit width $n$, insertion budget $w$, and membership-query budget $r$. The grader fixes $p$ before invoking your function. Return the recovered permutation in index order."
         },
         {
          "type": "p",
          "text": "For C, use the following signature and write $p_i$ to `result[i]` instead."
         },
         {
          "type": "code",
          "language": "c",
          "text": "#include \"messy_c.h\"\n\nvoid restore_permutation(int n, int w, int r, int* result);"
         }
        ]
       },
       {
        "title": "Grader functions",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void add_element(std::string x);\nvoid compile_set();\nbool check_element(std::string x);"
         },
         {
          "type": "p",
          "text": "`add_element(x)` inserts the integer encoded by `x`. A repeated insertion leaves the set unchanged but still counts as a call. Use no more than $w$ insertions, all before compilation."
         },
         {
          "type": "p",
          "text": "Call `compile_set()` exactly once: it applies $p$ to every member of the set. After it finishes, make at most $r$ calls to `check_element(x)`; a call yields `true` if `x` belongs to the resulting set, and `false` otherwise."
         },
         {
          "type": "p",
          "text": "Every argument `x` is a string of $n$ characters drawn from `0` and `1`, with the most significant bit on the left. Invalid arguments or violations of the order or call limits receive Wrong Answer."
         }
        ]
       },
       {
        "title": "Subtasks",
        "blocks": [
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "$n$",
           "$w$",
           "$r$"
          ],
          "rows": [
           [
            "1",
            "20",
            "8",
            "256",
            "256"
           ],
           [
            "2",
            "18",
            "32",
            "320",
            "1024"
           ],
           [
            "3",
            "11",
            "32",
            "1024",
            "320"
           ],
           [
            "4",
            "21",
            "128",
            "1792",
            "1792"
           ],
           [
            "5",
            "30",
            "128",
            "896",
            "896"
           ]
          ]
         },
         {
          "type": "p",
          "text": "Only subtask 1 additionally limits the number of indices with $p_i\\ne i$ to at most two. The oj.uz limits are 2 seconds and 512 MiB."
         }
        ]
       },
       {
        "title": "Sample API session",
        "blocks": [
         {
          "type": "p",
          "text": "The official example uses four bits and budgets of 16 writes and 16 queries. In the table, `void` marks completion of a call that has no return value."
         },
         {
          "type": "table",
          "headers": [
           "Function executed by",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "program",
            "call",
            "restore_permutation(4, 16, 16)"
           ],
           [
            "grader",
            "call",
            "add_element(\"0001\")"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "add_element(\"0011\")"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "add_element(\"0100\")"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "compile_set()"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "check_element(\"0001\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"0010\")"
           ],
           [
            "grader",
            "return",
            "true"
           ],
           [
            "grader",
            "call",
            "check_element(\"0100\")"
           ],
           [
            "grader",
            "return",
            "true"
           ],
           [
            "grader",
            "call",
            "check_element(\"1000\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"0011\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"0101\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"1001\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"0110\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "grader",
            "call",
            "check_element(\"1010\")"
           ],
           [
            "grader",
            "return",
            "true"
           ],
           [
            "grader",
            "call",
            "check_element(\"1100\")"
           ],
           [
            "grader",
            "return",
            "false"
           ],
           [
            "program",
            "return",
            "[2,1,3,0]"
           ]
          ]
         },
         {
          "type": "p",
          "text": "The only permutation consistent with these query results is $[2,1,3,0]$."
         }
        ]
       },
       {
        "title": "Local grader",
        "blocks": [
         {
          "type": "p",
          "text": "The sample grader reads $n,w,r$ on the first line, followed by the $n$ permutation entries on the second line. It prints the permutation returned by your function. This is the local grader’s input and output, not the interface for submissions. Do not use standard input or output in your submission."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4 16 16\n2 1 3 0"
         },
         {
          "type": "code",
          "language": "Output",
          "text": "2 1 3 0"
         }
        ]
       },
       {
        "title": "Source and licence",
        "blocks": [
         {
          "type": "p",
          "text": "By Shi-Chun Tsai, IOI 2016, Day 2, Problem 2. The original is under CC BY. Erdene Club adapted the statement in both languages and reformatted the sample as a function trace."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi.te.lv/locations/ioi16/contest/day2/messy.pdf"
           },
           {
            "label": "Archived Mongolian translation",
            "url": "https://ioi.te.lv/locations/ioi16/contest/day2/messy/messy-MNG.pdf"
           },
           {
            "label": "Licence",
            "url": "https://ioi.te.lv/locations/ioi16/contest/"
           },
           {
            "label": "Author credit",
            "url": "https://ioinformatics.org/files/ioi2016solutions.pdf#page=11"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI16_messy"
           },
           {
            "label": "Sample grader package",
            "url": "https://static.oj.uz/problem/a14d67988bf0e200243d3289bfc178b4/attachment/db940363000e16aa498b1c8e1054a7eac33108daa7d85eb240f27020c42f685a/grader.zip"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi16/contest/day2/messy.pdf",
    "sourceSha256": "2c43b344fdf8d33543bd8b83ade3f78c7d426367a200c4186ff12ee96340b7ee",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi16/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI16_messy",
   "tags": [
    "interactive",
    "usaco guide",
    "divide and conquer"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI16_messy",
   "messy",
   "ioi16p5"
  ],
  "stage": "Application",
  "reason": "Хоёртын мөрүүд нэмээд, тэдгээрийн байрлалыг сольсны дараах олонлогоос нууц сэлгэмлийг сэргээнэ.",
  "reasonEn": "Recover a hidden permutation using binary strings inserted into a set before the permutation is applied.",
  "inLesson": true
 },
 {
  "body": {
   "source": "JOI",
   "ref": "JOI20_stray",
   "title": "Stray Cat",
   "url": "https://oj.uz/problem/view/JOI20_stray",
   "rating": 2700,
   "statement": {
    "id": "statement-joi20-stray",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Төөрсөн муур",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "JOI хотын $N$ суурин $0$-ээс $N-1$ хүртэл дугаартай. $M$ замын $i$-р зам $U_i$ болон $V_i$ сууринг хоёр чиглэлд холбоно. Сүлжээ холбоост, хоёр сууринг давхар холбосон зам байхгүй. Шоргоолж Энтони $0$-р сууринд амьдардаг."
       },
       {
        "type": "p",
        "text": "Энтони муур Кэтринийг гэртээ хүргэхийн тулд зам бүрт $0$-ээс $A-1$ хүртэлх тэмдгүүдийн нэгийг урьдчилан тавина. Кэтрин замын сүлжээ болон өөрийн одоогийн суурингийн дугаарыг мэдэхгүй. Тэр хамгийн сүүлд туулсан замаа таньж чадна. Бусад замыг зөвхөн тэмдгээр нь ялгаж, тэмдэг тус бүртэй хэдэн зам байгааг тоолж чадна."
       },
       {
        "type": "p",
        "text": "Кэтрин $S$ суурингаас хөдөлнө. $S$-ээс $0$ хүртэлх хамгийн богино замын уртыг $d$ гэе. Кэтрин хамгийн ихдээ $d+B$ удаа зам туулж $0$-д хүрэх ёстой. Хоёр талын стратегийг хамтад нь хэрэгжүүл."
       }
      ]
     },
     {
      "title": "Энтони: зам тэмдэглэх",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "std::vector<int> Mark(int N, int M, int A, int B, std::vector<int> U, std::vector<int> V);"
       },
       {
        "type": "p",
        "text": "`Anthony.cpp` файлд `Anthony.h` оруул. Шалгагч `Mark`-ийг эхэнд нь нэг удаа дуудна. $N$, $M$ нь суурин, замын тоо; $A$ нь тэмдгийн төрөл, $B$ нь зөвшөөрөх илүү алхмын тоо. $U$, $V$ нь $M$ урттай бөгөөд $i$-р замын хоёр үзүүрийг агуулна. Яг $M$ элементтэй $x$ массив буцаа. $x[i]$ нь $i$-р замын тэмдэг бөгөөд $0\\le x[i]<A$."
       }
      ]
     },
     {
      "title": "Кэтрин: зам сонгох",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Init(int A, int B);"
       },
       {
        "type": "p",
        "text": "`Catherine.cpp` файлд `Catherine.h` оруул. Эхэнд `Init`-ийг $A$, $B$ утгаар нэг удаа дуудна."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "int Move(std::vector<int> y);"
       },
       {
        "type": "p",
        "text": "Дөнгөж ирсэн суурин $0$ биш бол `Move`-ийг дуудна. $y$ нь $A$ урттай: $y[j]$ бол одоогийн сууринд холбогдсон $j$ тэмдэгтэй замын тоо. Хамгийн сүүлд туулсан зам байвал түүнийг тоонд оруулахгүй."
       },
       {
        "type": "p",
        "text": "Хамгийн сүүлд туулсан замаараа буцах бол $-1$ буцаана; анхны дуудлагад ингэж болохгүй. Бусад үед $0\\le z<A$ ба $y[z]>0$ байх $z$-г буцаана. Шалгагч $z$ тэмдэгтэй боломжит замуудаас алийг нь ч сонгож болно, санамсаргүй сонгоно гэсэн баталгаа байхгүй."
       },
       {
        "type": "p",
        "text": "Албан ёсны шалгалтад хоёр тал тусдаа процесс тул глобал хувьсагчаар мэдээлэл дамжуулахгүй. Тэмцээний шалгагчтай холбох үед зөрчил гарахаас сэргийлж дотоод функц, глобал хувьсагчаа нэргүй namespace-д байрлуул. Стандарт оролт, гаралт болон өөр файл ашиглах хориотой; алдаа оношлох мэдээллийг stderr-д бичиж болно."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\le N\\le20000$, $1\\le M\\le20000$, $1\\le S\\le N-1$. $0\\le U_i<V_i\\le N-1$ ба $(U_i,V_i)$ хосууд ялгаатай. Сүлжээ холбоост."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "2",
          "$A=4, B=0, M=N-1$"
         ],
         [
          "2",
          "2",
          "$A=4, B=0$"
         ],
         [
          "3",
          "2",
          "$A=3, B=0, M=N-1$"
         ],
         [
          "4",
          "9",
          "$A=3,B=0$"
         ],
         [
          "5",
          "5",
          "$A=2,B=2N,M=N-1,6\\le N\\le500$"
         ],
         [
          "6",
          "71",
          "$A=2,B=12,M=N-1$"
         ],
         [
          "7",
          "9",
          "$A=2,B=6,M=N-1$"
         ]
        ]
       },
       {
        "type": "table",
        "headers": [
         "Алдааны код",
         "Шалтгаан"
        ],
        "rows": [
         [
          "1",
          "Mark-ийн буцаасан массивын урт M биш."
         ],
         [
          "2",
          "Буцаасан тэмдэг [0, A−1] завсраас гадуур."
         ],
         [
          "3",
          "Move функц [−1, A−1] завсраас гадуур утга буцаасан."
         ],
         [
          "4",
          "Move-ийн анхны дуудлага −1 буцаасан."
         ],
         [
          "5",
          "Move явах боломжтой замгүй тэмдгийг сонгосон."
         ],
         [
          "6",
          "Кэтрин d+B алхамд 0-р сууринд хүрээгүй."
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд Кэтрин $1,5,1,2,0$ дарааллаар явна. Хамгийн богино зам $1,2,0$ тул $d=2$; жишээний дөрвөн алхам $d+B=8$-аас хэтрээгүй. Энэ жишээ 7-р дэд бодлогын нөхцөлийг хангана."
       },
       {
        "type": "table",
        "headers": [
         "Ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага / утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "Mark(7,6,2,6,[0,0,1,1,1,4],[2,4,2,3,5,6])"
         ],
         [
          "program",
          "return",
          "[1,0,0,1,0,1]"
         ],
         [
          "program",
          "call",
          "Init(2,6)"
         ],
         [
          "program",
          "return",
          "(none)"
         ],
         [
          "program",
          "call",
          "Move([2,1])"
         ],
         [
          "program",
          "return",
          "0"
         ],
         [
          "program",
          "call",
          "Move([0,0])"
         ],
         [
          "program",
          "return",
          "-1"
         ],
         [
          "program",
          "call",
          "Move([1,1])"
         ],
         [
          "program",
          "return",
          "0"
         ],
         [
          "program",
          "call",
          "Move([0,1])"
         ],
         [
          "program",
          "return",
          "1"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Тэмцээний жишээ шалгагч эхний мөрөөс `N M A B S`, дараагийн $M$ мөрөөс `U[i] V[i]` уншина. Нэг процесс ашиглах тул жинхэнэ шалгалтаас өөр. Жишээ оролт:"
       },
       {
        "type": "code",
        "language": "Input",
        "text": "7 6 2 6 1\n0 2\n0 4\n1 2\n1 3\n1 5\n4 6"
       },
       {
        "type": "code",
        "language": "Text",
        "text": "g++ -std=gnu++14 -O2 -o grader grader.cpp Anthony.cpp Catherine.cpp"
       },
       {
        "type": "p",
        "text": "Локал шалгагч 1–5-р алдааг кодоор нь, $N+B$ алхамд хүрэхгүй бол `Wrong Answer; Number of moves > N + B` гэж мэдээлнэ. Хүрвэл `Number of moves = 4` гэх мэтээр алхмаа хэвлэнэ; $d+B$ босгыг тусад нь шалгадаггүй. Ижил тэмдэгтэй замуудаас жигд санамсаргүй сонгоно. Өөр санамсаргүй үр ашиглах бол жишээ нь `./grader 2020` гэж ажиллуул."
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогч: Шого Мүрай (村井翔悟). Японы мэдээлэл зүйн олимпиадын хороо, JOI 2019/2020 хаврын бэлтгэл, 3-р өдөр. Erdene Club нөхцөлийг Монгол хэлээр хөрвүүлж, Англи хэлээр вебд тохируулан найруулж, жишээг дуудлагын хүснэгтээр үзүүлэв. Хоёр хувилбар CC BY-SA 4.0 лицензтэй."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи эх",
          "url": "https://www2.ioi-jp.org/camp/2020/2020-sp-tasks/day3/stray-en.pdf"
         },
         {
          "label": "Зохион байгуулагчийн архив",
          "url": "https://www2.ioi-jp.org/camp/2020/2020-sp-tasks/index.html"
         },
         {
          "label": "JOI-ийн лицензийн журам",
          "url": "https://www2.ioi-jp.org/joi/task_license.html"
         },
         {
          "label": "CC BY-SA 4.0",
          "url": "https://creativecommons.org/licenses/by-sa/4.0/"
         },
         {
          "label": "Бодолт илгээх",
          "url": "https://oj.uz/problem/view/JOI20_stray"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Stray Cat",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "JOI City consists of $N$ towns with IDs $0$ through $N-1$. Road $i$ joins $U_i$ and $V_i$ in both directions. The graph of the $M$ roads is connected and has no repeated edges. Anthony the ant lives in town $0$."
         },
         {
          "type": "p",
          "text": "Before Catherine the cat arrives, Anthony assigns one of $A$ marks, numbered $0$ through $A-1$, to every road. Catherine does not know the map or her current town ID. She can identify the road she just used; on the other incident roads, she can tell only their marks and how many roads have each mark."
         },
         {
          "type": "p",
          "text": "From her starting town $S$, let $d$ be the distance to town $0$. She must reach $0$ after at most $d+B$ road traversals. Implement the marking and navigation strategies together."
         }
        ]
       },
       {
        "title": "Anthony: mark the roads",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "std::vector<int> Mark(int N, int M, int A, int B, std::vector<int> U, std::vector<int> V);"
         },
         {
          "type": "p",
          "text": "Include `Anthony.h` in `Anthony.cpp`. The grader calls `Mark` once at the start. The arguments give the number of towns and roads $N,M$, the number of marks $A$, the permitted extra moves $B$, and the endpoint arrays $U,V$ of length $M$. Return exactly $M$ entries with the mark $x[i]$ of road $i$ in the range $0\\le x[i]<A$."
         }
        ]
       },
       {
        "title": "Catherine: choose a road",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Init(int A, int B);"
         },
         {
          "type": "p",
          "text": "Include `Catherine.h` in `Catherine.cpp`. The grader calls `Init` once at the start with $A$ and $B$."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "int Move(std::vector<int> y);"
         },
         {
          "type": "p",
          "text": "Whenever Catherine arrives at a town other than $0$, the grader calls `Move`. The array $y$ has length $A$. Entry $y[j]$ counts the incident roads marked $j$, omitting the most recently traversed road if there is one."
         },
         {
          "type": "p",
          "text": "Return $-1$ to take that last road back; this is invalid on the first call. Otherwise return a mark $z$ with $0\\le z<A$ and $y[z]>0$. The grader can choose any eligible road with the selected mark. Its choice is not necessarily random."
         },
         {
          "type": "p",
          "text": "The real grader uses separate processes, so globals cannot communicate between the two roles. Put globals and internal helpers in an unnamed namespace to avoid linking conflicts in the contest grader. Do not use standard input, standard output, or files; debug messages may go to standard error."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\le N\\le20000$, $1\\le M\\le20000$, and $1\\le S\\le N-1$. Each edge has $0\\le U_i<V_i\\le N-1$; the endpoint pairs are distinct and the graph is connected."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional conditions"
          ],
          "rows": [
           [
            "1",
            "2",
            "$A=4, B=0, M=N-1$"
           ],
           [
            "2",
            "2",
            "$A=4, B=0$"
           ],
           [
            "3",
            "2",
            "$A=3, B=0, M=N-1$"
           ],
           [
            "4",
            "9",
            "$A=3,B=0$"
           ],
           [
            "5",
            "5",
            "$A=2,B=2N,M=N-1,6\\le N\\le500$"
           ],
           [
            "6",
            "71",
            "$A=2,B=12,M=N-1$"
           ],
           [
            "7",
            "9",
            "$A=2,B=6,M=N-1$"
           ]
          ]
         },
         {
          "type": "table",
          "headers": [
           "Error code",
           "Condition"
          ],
          "rows": [
           [
            "1",
            "Length of the array returned by Mark is not M."
           ],
           [
            "2",
            "A returned mark is outside [0, A−1]."
           ],
           [
            "3",
            "Move returned a value outside [−1, A−1]."
           ],
           [
            "4",
            "The first call to Move returned −1."
           ],
           [
            "5",
            "Move selected a mark with no available road."
           ],
           [
            "6",
            "Catherine did not reach town 0 within d+B moves."
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: grader API calls",
        "blocks": [
         {
          "type": "p",
          "text": "In the official example, Catherine visits towns $1,5,1,2,0$ in order. The shortest route is $1,2,0$, so $d=2$ and the four moves are within $d+B=8$. The example satisfies subtask 7."
         },
         {
          "type": "table",
          "headers": [
           "Executing side",
           "Event",
           "Call / value"
          ],
          "rows": [
           [
            "program",
            "call",
            "Mark(7,6,2,6,[0,0,1,1,1,4],[2,4,2,3,5,6])"
           ],
           [
            "program",
            "return",
            "[1,0,0,1,0,1]"
           ],
           [
            "program",
            "call",
            "Init(2,6)"
           ],
           [
            "program",
            "return",
            "(none)"
           ],
           [
            "program",
            "call",
            "Move([2,1])"
           ],
           [
            "program",
            "return",
            "0"
           ],
           [
            "program",
            "call",
            "Move([0,0])"
           ],
           [
            "program",
            "return",
            "-1"
           ],
           [
            "program",
            "call",
            "Move([1,1])"
           ],
           [
            "program",
            "return",
            "0"
           ],
           [
            "program",
            "call",
            "Move([0,1])"
           ],
           [
            "program",
            "return",
            "1"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The sample grader reads `N M A B S` and then $M$ lines of `U[i] V[i]`. It runs both roles in one process, unlike the official judge. Sample input:"
         },
         {
          "type": "code",
          "language": "Input",
          "text": "7 6 2 6 1\n0 2\n0 4\n1 2\n1 3\n1 5\n4 6"
         },
         {
          "type": "code",
          "language": "Text",
          "text": "g++ -std=gnu++14 -O2 -o grader grader.cpp Anthony.cpp Catherine.cpp"
         },
         {
          "type": "p",
          "text": "It reports errors 1–5 by code. If the walk exceeds its $N+B$ bound without reaching town $0$, it reports `Wrong Answer; Number of moves > N + B`. Otherwise it prints the move count, for example `Number of moves = 4`, without checking the official $d+B$ bound. Among equally marked roads it samples uniformly. To set a different pseudorandom seed, run for example `./grader 2020`."
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Proposed by Shogo Murai (村井翔悟). Japanese Olympiad in Informatics committee, JOI 2019/2020 spring training camp, day 3. Erdene Club translated the statement into Mongolian, adapted the English presentation, and reformatted the example as a call trace. Both renditions are under CC BY-SA 4.0."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://www2.ioi-jp.org/camp/2020/2020-sp-tasks/day3/stray-en.pdf"
           },
           {
            "label": "Organizer archive",
            "url": "https://www2.ioi-jp.org/camp/2020/2020-sp-tasks/index.html"
           },
           {
            "label": "JOI licensing policy",
            "url": "https://www2.ioi-jp.org/joi/task_license.html"
           },
           {
            "label": "CC BY-SA 4.0",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/"
           },
           {
            "label": "Submit to external judge",
            "url": "https://oj.uz/problem/view/JOI20_stray"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www2.ioi-jp.org/camp/2020/2020-sp-tasks/day3/stray-en.pdf",
    "sourceSha256": "6a003276bb3b0128da2ad21b88a5101309588a0b5d257aa071a1cc0ccade6451",
    "rightsBasis": "licensed",
    "rightsReference": "https://www2.ioi-jp.org/joi/task_license.html",
    "license": "CC BY-SA 4.0",
    "attribution": "Shogo Murai and Japanese Olympiad in Informatics committee, JOI 2019/2020 spring training camp, day 3",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "JOI20_stray",
   "tags": [
    "communication",
    "interactive",
    "graphs",
    "trees",
    "usaco guide"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "JOI20_stray",
   "stray",
   "JOISC20_stray"
  ],
  "stage": "Challenge",
  "reason": "Графын ирмэгүүдэд тэмдэг тавьж, зөвхөн ойрын орчны мэдээллээр замаа сонгох аялагчийг чиглүүлнэ.",
  "reasonEn": "Mark the graph's edges so a traveler can choose a route using only local information.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI14_rail",
   "title": "Rail",
   "url": "https://oj.uz/problem/view/IOI14_rail",
   "rating": 2800,
   "statement": {
    "id": "statement-ioi14-rail",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Төмөр зам",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Төмөр замын $m$ блокийг баруунаас зүүн тийш $0$-ээс $m-1$ хүртэл дугаарлана. Хойд замаар зөвхөн баруун тийш, өмнөд замаар зөвхөн зүүн тийш явна. Хөрш хоёр блокийн ижил талын замууд холбогчоор нийлнэ."
       },
       {
        "type": "p",
        "text": "Блок бүр хоосон эсвэл нэг өртөөтэй. $C$ төрлийн өртөө хойд замаас хүлээн авч өмнөд зам руу гаргана. $D$ төрөл эсрэгээрээ өмнөдөөс хойд зам руу шилжүүлнэ. Хоосон блокт зам солих боломжгүй."
       },
       {
        "type": "p",
        "text": "Өртөөнүүд $0$-ээс $n-1$ хүртэл дугаартай. Дурын өртөөнөөс дурын өөр өртөө рүү очих зам бий. Хоёр өртөөний хоорондох зай гэдэг нь тэднийг холбосон зөвшөөрөгдөх замууд дундах хамгийн цөөн дайрах холбогчийн тоо юм. $0$-р өртөөний блокийн дугаар мэдэгдэж байгаа ба түүний төрөл нь $C$. Шалгагчаас зай асууж, бүх өртөөний блок ба төрлийг ол."
       }
      ]
     },
     {
      "title": "Шалгагчийн интерфэйс",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void findLocation(int n, int first, int location[], int stype[]);"
       },
       {
        "type": "p",
        "text": "`n` нь өртөөний тоо. `first` нь $0$-р өртөө байгаа блокийн дугаар. `location` болон `stype` нь тус бүр $n$ элементтэй массив. C/C++ дээр `rail.h`-ийг оруулж, `rail.c` эсвэл `rail.cpp` файлд функцийг хэрэгжүүл. Анхны тэмцээн Pascal-ын `rail.pas` файлыг мөн дэмжиж байв."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "int getDistance(int i, int j);"
       },
       {
        "type": "p",
        "text": "`getDistance(i, j)` нь $i$-р өртөөнөөс $j$-р өртөө хүртэлх зайг өгнө. Хүчинтэй ижил хоёр дугаарт $0$, $[0,n-1]$ завсраас гадуурх дугаарт албан ёсны нөхцөлөөр $-1$ өгнө. Зөв шийдэл зөвхөн хүчинтэй дугаар асууна."
       },
       {
        "type": "code",
        "language": "pascal",
        "text": "procedure findLocation(n, first : longint; var location, stype : array of longint);"
       },
       {
        "type": "code",
        "language": "pascal",
        "text": "function getDistance(i, j: longint): longint;"
       }
      ]
     },
     {
      "title": "Хариу өгөх",
      "blocks": [
       {
        "type": "p",
        "text": "`findLocation`-оос буцахын өмнө өртөө бүрийн блокийн дугаарыг `location[i]`-д бич. `stype[i]`-д $C$ төрлийн хувьд $1$, $D$ төрлийн хувьд $2$ бич. Тэмцээнд стандарт оролт унших эсвэл стандарт гаралтад хариу хэвлэх шаардлагагүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "Бүх дэд бодлогод $m\\le1\\,000\\,000$. Доорх нь тэмцээний албан ёсны асуулгын хязгаар. Хэтрүүлбэл буруу хариулт болно."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "$n$",
         "Асуулгын дээд тоо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "8",
          "$1\\le n\\le100$",
          "Хязгааргүй",
          "$0$-ээс бусад бүх өртөө $D$ төрөлтэй."
         ],
         [
          "2",
          "22",
          "$1\\le n\\le100$",
          "Хязгааргүй",
          "$0$-р өртөөний баруун талд байгаа өртөө бүр $C$, зүүн талд байгаа өртөө бүр $D$ төрөлтэй."
         ],
         [
          "3",
          "26",
          "$1\\le n\\le5000$",
          "$n(n-1)/2$",
          "Байхгүй."
         ],
         [
          "4",
          "44",
          "$1\\le n\\le5000$",
          "$3(n-1)$",
          "Байхгүй."
         ]
        ]
       }
      ]
     },
     {
      "title": "Функцийн дуудлагын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Эхийн зурагт блок $1,2,3$ дээр тус тус $3,0,2$-р өртөө ($C$), блок $5$ дээр $1$-р өртөө ($D$) байрлана. $0$-р өртөөнөөс өмнөд замаар зүүн тийш явж $5$-р блок дээр зам солиод, хойд замаар баруун тийш буцаж $2$-р өртөөнд хүрнэ. Блокуудын дараалал $2,3,4,5,4,3$ тул таван холбогч дайрна."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "grader",
          "call",
          "getDistance(0, 2)"
         ],
         [
          "grader",
          "return",
          "5"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Энэ зурагт тохирох эцсийн массивууд: `location = [2,5,3,1]`, `stype = [1,2,1,1]`."
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Локал шалгагчийн эхний мөрд дэд бодлогын дугаар, хоёр дахь мөрд $n$ өгнө. Дараагийн $n$ мөрд өртөөний дугаарын дарааллаар төрөл ба блокийн дугаар өгнө. Шалгагч массивуудыг тулгаад `Correct` эсвэл `Incorrect` хэвлэнэ. Энэ оролтыг таны функц биш, тусдаа шалгагч уншина."
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Vytautas Gruslys-ийн “Rail”, IOI 2014, 1-р өдөр. Erdene Club албан ёсны CC BY 3.0 эхээс вебийн Монгол/Англи найруулга бэлтгэж, зургийн жишээг функцийн дуудлагын хүснэгтээр үзүүлэв. Монгол архив дахь зүг чигийн зөрүүг албан ёсны англи эх болон зурагтай тулгаж засав."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи эх",
          "url": "https://ioi.te.lv/locations/ioi14/contest/day1/rail/rail.pdf"
         },
         {
          "label": "Тэмцээний монгол орчуулга",
          "url": "https://ioi.te.lv/locations/ioi14/contest/day1/rail/mng.pdf"
         },
         {
          "label": "Зохиогч ба нийтлэх нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi14/contest/"
         },
         {
          "label": "CC BY 3.0",
          "url": "https://creativecommons.org/licenses/by/3.0/"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI14_rail"
         },
         {
          "label": "Локал шалгагчийн багц",
          "url": "https://static.oj.uz/problem/5737499262fd3c347058158b651aa59c/attachment/5fe378a7005c104b6d8d96b6ad40770ce56c95f0f5d040bb7370a719a0864e2c/rail-templates.tar"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Rail",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "The railway has $m$ consecutive blocks, numbered $0$ through $m-1$ from west to east. The north track carries traffic west, and the south track carries it east. A connector joins neighboring blocks on each track."
         },
         {
          "type": "p",
          "text": "A block is empty or has one station. A type $C$ station takes a train from the north track to the south track; a type $D$ station takes it from south to north. An empty block does not let a train change tracks."
         },
         {
          "type": "p",
          "text": "There are $n$ stations with indices $0$ through $n-1$. Every station can reach every other station. The distance between stations is the fewest connectors crossed on any permitted route between them. Station $0$ is type $C$ and its block is known. Use distance queries to reconstruct the block and type of every station."
         }
        ]
       },
       {
        "title": "Grader interface",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void findLocation(int n, int first, int location[], int stype[]);"
         },
         {
          "type": "p",
          "text": "`n` gives the station count and `first` gives the block of station $0$. The arrays `location` and `stype` each have $n$ elements. In C/C++, include `rail.h` and implement the function in `rail.c` or `rail.cpp`. The original contest also accepted a Pascal file `rail.pas`."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "int getDistance(int i, int j);"
         },
         {
          "type": "p",
          "text": "`getDistance(i, j)` gives the distance from station $i$ to station $j$. Equal valid indices give $0$; the official statement specifies $-1$ for indices outside $[0,n-1]$. A solution should only query valid station indices."
         },
         {
          "type": "code",
          "language": "pascal",
          "text": "procedure findLocation(n, first : longint; var location, stype : array of longint);"
         },
         {
          "type": "code",
          "language": "pascal",
          "text": "function getDistance(i, j: longint): longint;"
         }
        ]
       },
       {
        "title": "Reporting the answer",
        "blocks": [
         {
          "type": "p",
          "text": "Before returning from `findLocation`, put the block of station $i$ in `location[i]`. Put $1$ in `stype[i]` for type $C$ and $2$ for type $D$. Your function does not read from standard input or print an answer."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "All subtasks have $m\\le1\\,000\\,000$. These are the original contest query budgets. Exceeding the budget results in a wrong answer."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "$n$",
           "Maximum calls",
           "Extra condition"
          ],
          "rows": [
           [
            "1",
            "8",
            "$1\\le n\\le100$",
            "Unlimited",
            "Every station other than $0$ has type $D$."
           ],
           [
            "2",
            "22",
            "$1\\le n\\le100$",
            "Unlimited",
            "Stations west of station $0$ have type $C$ and stations east of it have type $D$."
           ],
           [
            "3",
            "26",
            "$1\\le n\\le5000$",
            "$n(n-1)/2$",
            "None."
           ],
           [
            "4",
            "44",
            "$1\\le n\\le5000$",
            "$3(n-1)$",
            "None."
           ]
          ]
         }
        ]
       },
       {
        "title": "Function call example",
        "blocks": [
         {
          "type": "p",
          "text": "In the original diagram, blocks $1,2,3$ hold stations $3,0,2$, respectively, all type $C$. Block $5$ holds station $1$, type $D$. From station $0$, follow the south track east to block $5$, change tracks, and head west on the north track to station $2$. This crosses five connectors, following blocks $2,3,4,5,4,3$."
         },
         {
          "type": "table",
          "headers": [
           "Function actor",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "grader",
            "call",
            "getDistance(0, 2)"
           ],
           [
            "grader",
            "return",
            "5"
           ]
          ]
         },
         {
          "type": "p",
          "text": "The completed arrays for the diagram are `location = [2,5,3,1]` and `stype = [1,2,1,1]`."
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The local grader reads the subtask number, then $n$, then $n$ lines in station order. Each of these lines contains the station type and block number. It checks your completed arrays and prints `Correct` or `Incorrect`. The grader, not your function, reads this input."
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "“Rail” by Vytautas Gruslys, IOI 2014 Day 1. Erdene Club adapted the CC BY 3.0 official statement for the web in Mongolian and English and rendered the original example query as a call table."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English original",
            "url": "https://ioi.te.lv/locations/ioi14/contest/day1/rail/rail.pdf"
           },
           {
            "label": "Contest Mongolian translation",
            "url": "https://ioi.te.lv/locations/ioi14/contest/day1/rail/mng.pdf"
           },
           {
            "label": "Author and publication terms",
            "url": "https://ioi.te.lv/locations/ioi14/contest/"
           },
           {
            "label": "CC BY 3.0",
            "url": "https://creativecommons.org/licenses/by/3.0/"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI14_rail"
           },
           {
            "label": "Local grader package",
            "url": "https://static.oj.uz/problem/5737499262fd3c347058158b651aa59c/attachment/5fe378a7005c104b6d8d96b6ad40770ce56c95f0f5d040bb7370a719a0864e2c/rail-templates.tar"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi14/contest/day1/rail/rail.pdf",
    "sourceSha256": "5c2fb8e35b6e3330d97363203282736e1c2a31518e1a08d0d387c1749dc9ee15",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi14/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI14_rail",
   "tags": [
    "interactive",
    "usaco guide",
    "graphs",
    "shortest paths"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI14_rail",
   "rail",
   "ioi14p1"
  ],
  "stage": "Challenge",
  "reason": "Өртөөнүүдийн хооронд явах зайг асууж, өртөө бүрийн байршил ба төрлийг сэргээнэ.",
  "reasonEn": "Reconstruct each station’s position and type from queries about travel distances.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI15_scales",
   "title": "Scales",
   "url": "https://oj.uz/problem/view/IOI15_scales",
   "rating": 2900,
   "statement": {
    "id": "statement-ioi15-scales",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Жинлүүр",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Аминад $1$-ээс $6$ хүртэл дугаарласан, жин нь бүгд ялгаатай зургаан зоос бий. Жин нь $A,B,C,D$ гэсэн дөрвөн тавагтай. Хэмжих бүрд $A,B,C$ тавагт тус бүр нэг зоос тавина. Зөвхөн дөрөв дэх горимд $D$ тавагт мөн нэг зоос тавина."
       },
       {
        "type": "p",
        "text": "Жингийн дөрвөн горимоор асуулт тавьж, зоосыг хөнгөнөөс хүнд рүү эрэмбэл. Зургаан шинэ зоос бүхий хэд хэдэн тест өгөгдөх бөгөөд аль болох цөөн хэмжилт хийхийг зорино."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функцүүд",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void init(int T);\nvoid orderCoins();"
       },
       {
        "type": "p",
        "text": "Шалгагч програмыг ажиллуулах бүрийн эхэнд `init(T)`-ийг яг нэг удаа дуудна. $T$ нь энэ ажиллуулалтын тестийн тоо бөгөөд $1\\le T\\le18$. Шаардлагатай бэлтгэлээ энд хийнэ. Дараа нь шалгагч тест бүрд `orderCoins()`-ийг нэг удаа дуудна."
       },
       {
        "type": "p",
        "text": "`orderCoins()` нь жинлэх функцүүдээр зөв дарааллыг тогтоогоод `answer(W)`-г яг нэг удаа дуудна. $W$ массивын `W[0]`-ээс `W[5]` хүртэл хөнгөнөөс хүнд рүү эрэмбэлсэн зоосны дугаарууд байна. `answer` дуудагдсаны дараа `orderCoins` дуусна. `init`, `orderCoins`, `answer` нь утга буцаахгүй."
       }
      ]
     },
     {
      "title": "Шалгагчийн жинлэх функцүүд",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int getHeaviest(int A, int B, int C);\nint getLightest(int A, int B, int C);\nint getMedian(int A, int B, int C);\nint getNextLightest(int A, int B, int C, int D);\nvoid answer(int W[]);"
       },
       {
        "type": "table",
        "headers": [
         "Функц",
         "Буцаах зоос"
        ],
        "rows": [
         [
          "getHeaviest(A, B, C)",
          "$A,B,C$-ээс хамгийн хүнд зоос."
         ],
         [
          "getLightest(A, B, C)",
          "$A,B,C$-ээс хамгийн хөнгөн зоос."
         ],
         [
          "getMedian(A, B, C)",
          "$A,B,C$-ээс жингээрээ дунд нь орох зоос."
         ],
         [
          "getNextLightest(A, B, C, D)",
          "$A,B,C$ дотроос $D$-ээс хүнд зооснуудын хамгийн хөнгөн нь. Тийм зоос байхгүй бол $A,B,C$-ийн хамгийн хөнгөн нь."
         ]
        ]
       },
       {
        "type": "p",
        "text": "Асуултын аргументууд нь $1$-ээс $6$ хүртэлх ялгаатай зоосны дугаар байна. Жинлэх дөрвөн функц бүгд $A,B,C$-ийн аль нэг дугаарыг буцаана."
       }
      ]
     },
     {
      "title": "Оноо",
      "blocks": [
       {
        "type": "p",
        "text": "Дэд бодлого байхгүй. Жинлэх дөрвөн функцийн дуудлага тус бүр нэг хэмжилтэд тооцогдоно. Аль нэг ажиллуулалтын аль нэг тестэд буруу эрэмбэлбэл нийт оноо $0$."
       },
       {
        "type": "p",
        "text": "Програмыг ажиллуулах тоо $r$-г тестийн өгөгдөл тогтооно. Ямар ч зургаан зоосыг эрэмбэлэхэд хангалттай хэмжилтийн хамгийн бага дээд тоог $Q$ гэе. Шалгагч $Q$-г зарлахгүй. Бүх ажиллуулалтын бүх тестэд хийсэн хэмжилтийн хамгийн их тоо $Q+y$ гэе. Нэг ажиллуулалтын хэмжилтийн хамгийн их тоо $Q+x$ байна. Хэрэв тухайн ажиллуулалтын бүх тестэд $Q$-ээс цөөн хэмжилт хийсэн бол $x=0$ гэж тооцно."
       },
       {
        "type": "p",
        "text": "Тухайн ажиллуулалтын оноо $\\dfrac{100}{r((x+y)/5+1)}$ бөгөөд аравтын бутархайн хоёр орон хүртэл доош тоймлоно. Бүх тестэд $Q$-ээс олонгүй хэмжилт хийвэл нийт $100$ оноо авна."
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Зоос хөнгөнөөс хүнд рүү $3,4,6,2,1,5$ дараалалтай байг. Дараах хүснэгтэд албан ёсны жишээний жинлэх дуудлагуудыг харуулав."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага буюу утга"
        ],
        "rows": [
         [
          "grader",
          "call",
          "getMedian(4, 5, 6)"
         ],
         [
          "grader",
          "return",
          "6"
         ],
         [
          "grader",
          "call",
          "getHeaviest(3, 1, 2)"
         ],
         [
          "grader",
          "return",
          "1"
         ],
         [
          "grader",
          "call",
          "getNextLightest(2, 3, 4, 5)"
         ],
         [
          "grader",
          "return",
          "3"
         ],
         [
          "grader",
          "call",
          "getNextLightest(1, 6, 3, 4)"
         ],
         [
          "grader",
          "return",
          "6"
         ],
         [
          "grader",
          "call",
          "getHeaviest(3, 5, 6)"
         ],
         [
          "grader",
          "return",
          "5"
         ],
         [
          "grader",
          "call",
          "getMedian(1, 5, 6)"
         ],
         [
          "grader",
          "return",
          "1"
         ],
         [
          "grader",
          "call",
          "getMedian(2, 4, 6)"
         ],
         [
          "grader",
          "return",
          "6"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Гурав дахь дуудлагад $2,3,4$ бүгд $5$-аас хөнгөн тул тэдгээрийн хамгийн хөнгөн $3$-ыг буцаана. Дөрөв дэх дуудлагад $1$ ба $6$ нь $4$-өөс хүнд бөгөөд тэдний хөнгөн нь $6$."
       },
       {
        "type": "p",
        "text": "Эцэст нь таны програм `answer([3, 4, 6, 2, 1, 5])` гэж зөв дарааллыг мэдээлнэ. Албан ёсны жишээнд энэ дуудлагад буцаах утга байхгүй."
       }
      ]
     },
     {
      "title": "Жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд тестийн тоо $T$ байна. Дараагийн $T$ мөр бүрд зоосны ялгаатай зургаан дугаарыг хөнгөнөөс хүнд рүү эрэмбэлж өгнө. Доорх нь албан ёсны шалгагчийн жишээ оролт."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "2\n1 2 3 4 5 6\n3 4 6 2 1 5"
       },
       {
        "type": "p",
        "text": "Жишээ шалгагч `answer()`-д өгсөн массивыг хэвлэнэ."
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогч: Eryk Kopczyński. IOI 2015-ийн архив бодлогыг CC BY лицензээр нийтэлсэн. Erdene Club англи өгүүлбэрийг вебд зориулан найруулж, монгол хэлээр орчуулж, шалгагчийн жишээг хүснэгтээр үзүүлэв."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi15/contest/day1/scales-en.pdf"
         },
         {
          "label": "Тэмцээний архив дахь монгол нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi15/contest/day1/scales/en-MNG.MNG.pdf"
         },
         {
          "label": "Архив ба лиценз",
          "url": "https://ioi.te.lv/locations/ioi15/contest/"
         },
         {
          "label": "Зохиогчийн лавлагаа",
          "url": "https://codeforces.com/blog/entry/19540"
         },
         {
          "label": "oj.uz шүүгч",
          "url": "https://oj.uz/problem/view/IOI15_scales"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Scales",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Amina has six coins, numbered $1$ to $6$, with distinct weights. Her scale has pans $A$, $B$, $C$, and $D$. All four modes use one coin in each of $A,B,C$; the fourth mode also takes a coin in $D$."
         },
         {
          "type": "p",
          "text": "Use the scale to order each set of six coins from lightest to heaviest. Aim to minimize the number of weighings."
         }
        ]
       },
       {
        "title": "Functions to implement",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void init(int T);\nvoid orderCoins();"
         },
         {
          "type": "p",
          "text": "At the start of each run the grader calls `init(T)` once, where $1\\le T\\le18$ is the number of test cases in that run. Do any initialization there. The grader then calls `orderCoins()` once per test case."
         },
         {
          "type": "p",
          "text": "In `orderCoins()`, find the order using the scale queries, then call `answer(W)` exactly once. The six entries `W[0]` through `W[5]` must give the coin numbers from lightest to heaviest. Return from `orderCoins` after reporting the answer. `init`, `orderCoins`, and `answer` do not return a value."
         }
        ]
       },
       {
        "title": "Grader queries",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int getHeaviest(int A, int B, int C);\nint getLightest(int A, int B, int C);\nint getMedian(int A, int B, int C);\nint getNextLightest(int A, int B, int C, int D);\nvoid answer(int W[]);"
         },
         {
          "type": "table",
          "headers": [
           "Function",
           "Returned coin"
          ],
          "rows": [
           [
            "getHeaviest(A, B, C)",
            "The heaviest of $A,B,C$."
           ],
           [
            "getLightest(A, B, C)",
            "The lightest of $A,B,C$."
           ],
           [
            "getMedian(A, B, C)",
            "The middle coin by weight among $A,B,C$."
           ],
           [
            "getNextLightest(A, B, C, D)",
            "Among $A,B,C$ heavier than $D$, the lightest one. If none is heavier than $D$, the lightest of all three."
           ]
          ]
         },
         {
          "type": "p",
          "text": "Every argument in a single query must be a distinct coin number from $1$ to $6$. Each scale query returns one of $A,B,C$."
         }
        ]
       },
       {
        "title": "Scoring",
        "blocks": [
         {
          "type": "p",
          "text": "There are no subtasks. Each call to one of the four scale queries counts as one weighing. One incorrectly ordered test anywhere in the runs gives a total score of zero."
         },
         {
          "type": "p",
          "text": "The test data determines the number of runs, $r$. Let $Q$ be the minimum worst-case number of weighings sufficient to sort any six coins on this scale; the task does not disclose it. Write the maximum number of weighings over all tests in all runs as $Q+y$. In one run, write its maximum as $Q+x$. Use $x=0$ if every test in that run took fewer than $Q$ weighings."
         },
         {
          "type": "p",
          "text": "That run scores $\\dfrac{100}{r((x+y)/5+1)}$, rounded down to two decimal places. Using at most $Q$ weighings in every test gives a total of $100$ points."
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "Suppose the coins are ordered $3,4,6,2,1,5$ from lightest to heaviest. These are the seven weighings in the official example."
         },
         {
          "type": "table",
          "headers": [
           "Function owner",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "grader",
            "call",
            "getMedian(4, 5, 6)"
           ],
           [
            "grader",
            "return",
            "6"
           ],
           [
            "grader",
            "call",
            "getHeaviest(3, 1, 2)"
           ],
           [
            "grader",
            "return",
            "1"
           ],
           [
            "grader",
            "call",
            "getNextLightest(2, 3, 4, 5)"
           ],
           [
            "grader",
            "return",
            "3"
           ],
           [
            "grader",
            "call",
            "getNextLightest(1, 6, 3, 4)"
           ],
           [
            "grader",
            "return",
            "6"
           ],
           [
            "grader",
            "call",
            "getHeaviest(3, 5, 6)"
           ],
           [
            "grader",
            "return",
            "5"
           ],
           [
            "grader",
            "call",
            "getMedian(1, 5, 6)"
           ],
           [
            "grader",
            "return",
            "1"
           ],
           [
            "grader",
            "call",
            "getMedian(2, 4, 6)"
           ],
           [
            "grader",
            "return",
            "6"
           ]
          ]
         },
         {
          "type": "p",
          "text": "In the third query, each of $2,3,4$ is lighter than $5$, so the result is the lightest of the three: $3$. In the fourth query, $1$ and $6$ are heavier than $4$, and $6$ is the lighter of those two."
         },
         {
          "type": "p",
          "text": "The program then reports the order with `answer([3, 4, 6, 2, 1, 5])`. This call has no return value."
         }
        ]
       },
       {
        "title": "Sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line is the test count $T$. Each of the following $T$ lines gives the six distinct coin numbers in order from lightest to heaviest. This is the input shown for the sample grader."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "2\n1 2 3 4 5 6\n3 4 6 2 1 5"
         },
         {
          "type": "p",
          "text": "The sample grader prints the array passed to `answer()`."
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Author: Eryk Kopczyński. The IOI 2015 archive releases the task under CC BY. Erdene Club adapted the English wording for the web, translated it into Mongolian, and laid out the recorded grader calls in a table."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi.te.lv/locations/ioi15/contest/day1/scales-en.pdf"
           },
           {
            "label": "Archived Mongolian statement",
            "url": "https://ioi.te.lv/locations/ioi15/contest/day1/scales/en-MNG.MNG.pdf"
           },
           {
            "label": "Archive and license",
            "url": "https://ioi.te.lv/locations/ioi15/contest/"
           },
           {
            "label": "Author credit",
            "url": "https://codeforces.com/blog/entry/19540"
           },
           {
            "label": "oj.uz judge",
            "url": "https://oj.uz/problem/view/IOI15_scales"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi15/contest/day1/scales-en.pdf",
    "sourceSha256": "5ddf6f3f576a7c0189b78e970aafa2c0d8cecc58ea6e1019447ba6751c6d95bf",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi15/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI15_scales",
   "tags": [
    "interactive",
    "usaco guide",
    "sorting"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI15_scales",
   "scales",
   "ioi15p2"
  ],
  "stage": "Challenge",
  "reason": "Зургаан зоосыг шалгагчийн жинлэлтийн функцүүдийг ашиглан хөнгөнөөс хүнд рүү эрэмбэлнэ.",
  "reasonEn": "Use the grader's weighing functions to order six coins from lightest to heaviest.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI18_highway",
   "title": "Highway Tolls",
   "url": "https://oj.uz/problem/view/IOI18_highway",
   "rating": 3000,
   "statement": {
    "id": "statement-ioi18-highway",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Хурдны замын төлбөр",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Японы $N$ хот $M$ хурдны замаар холбогдоно. Зам бүр хоёр өөр хотыг холбож, хоёр чиглэлд зорчиж болно. Ижил хос хотыг холбосон хоёр зам байхгүй, мөн аль ч хотоос бусад хотод хүрч болно."
       },
       {
        "type": "p",
        "text": "Замын ачаалал бага бол ашиглалтын төлбөр $A$ иен, их бол $B$ иен. $A<B$ бөгөөд энэ хоёр үнийг та мэднэ. Шалгагчийн төхөөрөмжид ялгаатай хоёр хот $S$ ба $T$ тогтоосон боловч дугаарыг нь танд өгөхгүй."
       },
       {
        "type": "p",
        "text": "Та нэг асуулгаар бүх замын ачааллыг заана. Төхөөрөмж тухайн төлбөрүүдээр $S$-ээс $T$ хүрэх хамгийн хямд маршрутын нийт төлбөрийг буцаана. Аль болох цөөн асуулгаар нууц хоёр хотыг ол."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функц",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "#include \"highway.h\"\n\nvoid find_pair(int N, std::vector<int> U, std::vector<int> V, int A, int B);"
       },
       {
        "type": "p",
        "text": "Шалгагч тест бүрд `find_pair`-ийг нэг удаа дуудна. Хотууд $0$-ээс $N-1$, замууд $0$-ээс $M-1$ хүртэл дугаарлагдана. `U`, `V` массив тус бүр $M$ урттай; $i$ дугаар замын төгсгөлүүд `U[i]` ба `V[i]`. $A$, $B$ нь ачаалал бага, их үеийн төлбөр."
       }
      ]
     },
     {
      "title": "Асуулга ба хариу",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "long long ask(const std::vector<int>& w);"
       },
       {
        "type": "p",
        "text": "`w` нь $M$ урттай массив. `w[i] = 0` бол $i$ дугаар замын төлбөр $A$, `w[i] = 1` бол $B$. Өөр утга зөвшөөрөхгүй. Функц хамгийн бага нийт төлбөрийг 64 битийн бүхэл тоогоор буцаана. Тест бүрд хамгийн ихдээ 100 удаа дуудна."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void answer(int s, int t);"
       },
       {
        "type": "p",
        "text": "`answer`-ийг яг нэг удаа дуудаж, олсон хоёр хотыг ямар ч дарааллаар өгнө. Буруу хот өгөх эсвэл дуудлагын дүрэм зөрчихөд Wrong Answer авна. Зөв бол асуулгын тоогоор оноо бодно."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба дэд бодлогууд",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\le N\\le90\\,000$, $1\\le M\\le130\\,000$, $1\\le A<B\\le10^9$. Зам бүрийн төгсгөл болон $S,T$ нь $0$-ээс $N-1$ хооронд. $S\\ne T$. Шалгагч асуулгаас хамаарч $S,T$-г өөрчлөхгүй. oj.uz дээр хугацаа 1.5 секунд, санах ой 256 MiB."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Дээд оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "5",
          "$S$ эсвэл $T$ нь $0$; $N\\le100$, $M=N-1$."
         ],
         [
          "2",
          "7",
          "$S$ эсвэл $T$ нь $0$; $M=N-1$."
         ],
         [
          "3",
          "6",
          "$M=N-1$; бүх $i$-д $U[i]=i$, $V[i]=i+1$."
         ],
         [
          "4",
          "33",
          "$M=N-1$."
         ],
         [
          "5",
          "18",
          "$A=1$, $B=2$."
         ],
         [
          "6",
          "31",
          "Нэмэлт нөхцөлгүй."
         ]
        ]
       },
       {
        "type": "p",
        "text": "Хариу зөв үед тухайн тестийн оноог `ask`-ийн дуудлагын тоо $X$-ээр доорх хүснэгтээс олно. Дэд бодлогын оноо нь түүнд багтсан тестүүдийн онооны хамгийн бага нь."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Тестийн оноо"
        ],
        "rows": [
         [
          "1",
          "$5$"
         ],
         [
          "2",
          "$X\\le60$: $7$; $X>60$: $0$"
         ],
         [
          "3",
          "$X\\le60$: $6$; $X>60$: $0$"
         ],
         [
          "4",
          "$X\\le60$: $33$; $X>60$: $0$"
         ],
         [
          "5",
          "$X\\le52$: $18$; $X>52$: $0$"
         ],
         [
          "6",
          "$X\\le50$: $31$; $51\\le X\\le52$: $21$; $X\\ge53$: $0$"
         ]
        ]
       }
      ]
     },
     {
      "title": "Функцийн дуудлагын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд $N=M=4$, $A=1$, $B=3$, нууц хотууд $S=1$ ба $T=3$. Замууд дугаарын дарааллаар `0–1`, `0–2`, `0–3`, `1–2`. Доор жишээний дөрвөн асуулгыг бүгдийг нь дараалан туршив. `void` нь дуудлага дууссан ч утга буцаагаагүйг илэрхийлнэ."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "find_pair(4, [0,0,0,1], [1,2,3,2], 1, 3)"
         ],
         [
          "grader",
          "call",
          "ask([0,0,0,0])"
         ],
         [
          "grader",
          "return",
          "2"
         ],
         [
          "grader",
          "call",
          "ask([0,1,1,0])"
         ],
         [
          "grader",
          "return",
          "4"
         ],
         [
          "grader",
          "call",
          "ask([1,0,1,0])"
         ],
         [
          "grader",
          "return",
          "5"
         ],
         [
          "grader",
          "call",
          "ask([1,1,1,1])"
         ],
         [
          "grader",
          "return",
          "6"
         ],
         [
          "grader",
          "call",
          "answer(1, 3)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "program",
          "return",
          "void"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Бүх замын ачаалал бага үед $1\\to0\\to3$ маршрут $1+1=2$ иен болно. Эцсийн хариуг `answer(3, 1)` гэж урвуу дарааллаар өгсөн ч зөв."
       }
      ]
     },
     {
      "title": "Локал шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд $N,M,A,B,S,T$ байна. Дараагийн $M$ мөр тус бүрд $U[i],V[i]$ байна. Энэ нь зөвхөн локал шалгагчийн оролт; илгээсэн бодолт шууд уншихгүй. Зөв бол шалгагч `Accepted: q` гэж хэвлэх бөгөөд `q` нь асуулгын тоо. Буруу бол `Wrong Answer: MSG` гэж хэвлэнэ."
       },
       {
        "type": "p",
        "text": "Дээрх дөрвөн асуулгыг туршсан хувилбарын локал оролт, гаралт:"
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4 4 1 3 1 3\n0 1\n0 2\n0 3\n1 2"
       },
       {
        "type": "code",
        "language": "Output",
        "text": "Accepted: 4"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Зохиогч: Shogo Murai. IOI 2018, хоёрдугаар өдөр, хоёрдугаар бодлого. Эх бодлого CC BY лицензтэй. Erdene Club нөхцөлийг вебд зориулан хоёр хэлээр найруулж, жишээг функцийн дуудлагын хүснэгтээр үзүүлэв."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi2018.jp/tasks/contest2/day2-highway.pdf"
         },
         {
          "label": "Архивын монгол орчуулга",
          "url": "https://ioi2018.jp/tasks/contest2/MNG-highway.pdf"
         },
         {
          "label": "Зохиогч ба лиценз",
          "url": "https://ioi2018.jp/competition/tasks/"
         },
         {
          "label": "Гадаад шүүгч",
          "url": "https://oj.uz/problem/view/IOI18_highway"
         },
         {
          "label": "Жишээ шалгагчийн багц",
          "url": "https://static.oj.uz/problem/a83733c8235874593b83f20d1e3b62ab/attachment/98bb4756499a2d0c79db3982fdc046974e952a06f470f446ed36b9c0cdc9cf3e/dist.zip"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Highway Tolls",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "The road network in Japan has $N$ cities and $M$ highways. All highways are two-way. Different highways cannot join the same pair of cities, no highway joins a city to itself, and the network is connected."
         },
         {
          "type": "p",
          "text": "A highway costs $A$ yen to use in light traffic and $B$ yen in heavy traffic. Both prices are known, and $A<B$. A device installed by the grader has two distinct hidden cities, $S$ and $T$."
         },
         {
          "type": "p",
          "text": "In one query, specify the traffic on every highway. The device reports the minimum total toll among routes between $S$ and $T$ at those prices. Identify the hidden pair using as few queries as possible."
         }
        ]
       },
       {
        "title": "Entry point",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "#include \"highway.h\"\n\nvoid find_pair(int N, std::vector<int> U, std::vector<int> V, int A, int B);"
         },
         {
          "type": "p",
          "text": "The grader runs `find_pair` once per test case. Cities are numbered $0$ to $N-1$, highways $0$ to $M-1$. Vectors `U` and `V` both have length $M$; entries `U[i]` and `V[i]` are the endpoints of highway $i$. $A$ and $B$ are the light- and heavy-traffic prices."
         }
        ]
       },
       {
        "title": "Query and final answer",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "long long ask(const std::vector<int>& w);"
         },
         {
          "type": "p",
          "text": "Pass a vector `w` of length $M$. On highway $i$, an entry of $0$ selects price $A$, and an entry of $1$ selects $B$. No other entries are valid. The result is the minimum toll as a 64-bit integer. Make at most 100 calls per test case."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void answer(int s, int t);"
         },
         {
          "type": "p",
          "text": "Call `answer` exactly once, with the two cities in either order. An incorrect pair or invalid interaction receives Wrong Answer. For a correct pair, the score depends on the query count."
         }
        ]
       },
       {
        "title": "Limits and subtasks",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\le N\\le90\\,000$, $1\\le M\\le130\\,000$, and $1\\le A<B\\le10^9$. Every endpoint and each of $S,T$ are in the range $0$ through $N-1$, and $S\\ne T$. The grader is non-adaptive: the pair is fixed before any queries. The oj.uz limits are 1.5 seconds and 256 MiB."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Max points",
           "Extra restriction"
          ],
          "rows": [
           [
            "1",
            "5",
            "One of $S,T$ is $0$; $N\\le100$, $M=N-1$."
           ],
           [
            "2",
            "7",
            "One of $S,T$ is $0$; $M=N-1$."
           ],
           [
            "3",
            "6",
            "$M=N-1$; $U[i]=i$ and $V[i]=i+1$ for all $i$."
           ],
           [
            "4",
            "33",
            "$M=N-1$."
           ],
           [
            "5",
            "18",
            "$A=1$, $B=2$."
           ],
           [
            "6",
            "31",
            "No extra restriction."
           ]
          ]
         },
         {
          "type": "p",
          "text": "For an accepted test case, the following table gives its points for $X$ calls to `ask`. Each subtask takes the minimum over its test cases."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points for a test case"
          ],
          "rows": [
           [
            "1",
            "$5$"
           ],
           [
            "2",
            "$X\\le60$: $7$; $X>60$: $0$"
           ],
           [
            "3",
            "$X\\le60$: $6$; $X>60$: $0$"
           ],
           [
            "4",
            "$X\\le60$: $33$; $X>60$: $0$"
           ],
           [
            "5",
            "$X\\le52$: $18$; $X>52$: $0$"
           ],
           [
            "6",
            "$X\\le50$: $31$; $51\\le X\\le52$: $21$; $X\\ge53$: $0$"
           ]
          ]
         }
        ]
       },
       {
        "title": "Sample API session",
        "blocks": [
         {
          "type": "p",
          "text": "The official example has $N=M=4$, $A=1$, $B=3$, and hidden cities $S=1$ and $T=3$. Highway order is `0–1`, `0–2`, `0–3`, `1–2`. This session runs all four listed examples in order. In the table, `void` means a function completed without a return value."
         },
         {
          "type": "table",
          "headers": [
           "Function executed by",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "program",
            "call",
            "find_pair(4, [0,0,0,1], [1,2,3,2], 1, 3)"
           ],
           [
            "grader",
            "call",
            "ask([0,0,0,0])"
           ],
           [
            "grader",
            "return",
            "2"
           ],
           [
            "grader",
            "call",
            "ask([0,1,1,0])"
           ],
           [
            "grader",
            "return",
            "4"
           ],
           [
            "grader",
            "call",
            "ask([1,0,1,0])"
           ],
           [
            "grader",
            "return",
            "5"
           ],
           [
            "grader",
            "call",
            "ask([1,1,1,1])"
           ],
           [
            "grader",
            "return",
            "6"
           ],
           [
            "grader",
            "call",
            "answer(1, 3)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "program",
            "return",
            "void"
           ]
          ]
         },
         {
          "type": "p",
          "text": "With light traffic everywhere, the route $1\\to0\\to3$ costs $1+1=2$ yen. The reversed answer `answer(3, 1)` is also correct."
         }
        ]
       },
       {
        "title": "Local grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line contains $N,M,A,B,S,T$. Each of the next $M$ lines contains $U[i],V[i]$. This is input for the local grader only; your submission does not read it. The local grader prints `Accepted: q` for a correct result, where `q` is the query count. Otherwise it prints `Wrong Answer: MSG`."
         },
         {
          "type": "p",
          "text": "Local input and output when playing all four queries in the session above:"
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4 4 1 3 1 3\n0 1\n0 2\n0 3\n1 2"
         },
         {
          "type": "code",
          "language": "Output",
          "text": "Accepted: 4"
         }
        ]
       },
       {
        "title": "Source and licence",
        "blocks": [
         {
          "type": "p",
          "text": "By Shogo Murai, IOI 2018, Day 2, Problem 2. The original is under CC BY. Erdene Club adapted the web statement in both languages and reformatted the sample as a function trace."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi2018.jp/tasks/contest2/day2-highway.pdf"
           },
           {
            "label": "Archived Mongolian translation",
            "url": "https://ioi2018.jp/tasks/contest2/MNG-highway.pdf"
           },
           {
            "label": "Author and licence",
            "url": "https://ioi2018.jp/competition/tasks/"
           },
           {
            "label": "External judge",
            "url": "https://oj.uz/problem/view/IOI18_highway"
           },
           {
            "label": "Sample grader package",
            "url": "https://static.oj.uz/problem/a83733c8235874593b83f20d1e3b62ab/attachment/98bb4756499a2d0c79db3982fdc046974e952a06f470f446ed36b9c0cdc9cf3e/dist.zip"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi2018.jp/tasks/contest2/day2-highway.pdf",
    "sourceSha256": "9751f2a0493a10393c1a8879c7ba71f0cfeb3dab2c1b325027455153a17b6857",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi2018.jp/competition/tasks/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI18_highway",
   "tags": [
    "interactive",
    "usaco guide",
    "graphs",
    "shortest paths"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Very Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI18_highway",
   "highway",
   "ioi18p5"
  ],
  "stage": "Olympiad extension",
  "reason": "Замын төлбөрүүдийг өөрчлөн хамгийн бага зорчих өртгийг асууж, нууц хоёр хотыг олно.",
  "reasonEn": "Identify two hidden cities by changing road tolls and querying the resulting minimum travel cost.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI17_simurgh",
   "title": "Simurgh",
   "url": "https://oj.uz/problem/view/IOI17_simurgh",
   "rating": 3200,
   "statement": {
    "id": "statement-ioi17-simurgh",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Симург",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Персийн домгийн баатар Зал Кабулын гүнж Рудабатай гэрлэхийн тулд аавынх нь өгсөн даалгаврыг биелүүлэх ёстой. Тэр аль замууд хааны гэр бүлийн ашигладаг зам болохыг тогтооно."
       },
       {
        "type": "p",
        "text": "Залын газрын зурагт $0$-ээс $n-1$ хүртэл дугаарласан $n$ хот, $0$-ээс $m-1$ хүртэл дугаарласан $m$ хоёр чиглэлтэй зам бий. Зам бүр хоёр өөр хотыг холбоно. Аль ч хоёр хотын хооронд хамгийн ихдээ нэг шууд зам байна. Хааны замуудыг газрын зурагт ялгаж тэмдэглээгүй."
       },
       {
        "type": "p",
        "text": "Яг $n-1$ замтай бөгөөд тэдгээр замаар аль ч хоёр хотын хооронд хүрч болдог замын олонлогийг алтан олонлог гэнэ. Өөрөөр хэлбэл энэ нь бүх хотыг хамарсан мод юм. Хааны бүх зам нийлээд нэг алтан олонлог үүсгэнэ. Симург шувуу таны сонгосон алтан олонлогийн хэдэн зам нь хааны зам болохыг хэлж чадна. Хамгийн ихдээ $q$ асуулт асууж бүх хааны замыг ол."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функц",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "std::vector<int> find_roads(int n, std::vector<int> u, std::vector<int> v);"
       },
       {
        "type": "p",
        "text": "$n$ нь хотын тоо. $u$, $v$ нь тус бүр $m$ урттай массив бөгөөд $i$ дугаартай зам $u[i]$ ба $v[i]$ хотыг холбоно. Хааны бүх замын дугаарыг дурын дарааллаар агуулсан $n-1$ урттай массив буцаа."
       }
      ]
     },
     {
      "title": "Шалгагчийн функц",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "int count_common_roads(const std::vector<int>& r);"
       },
       {
        "type": "p",
        "text": "Алтан олонлог үүсгэх $n-1$ замын дугаарыг $r$ массиваар дурын дарааллаар өгнө. Шалгагч эдгээрээс хэд нь хааны зам болохыг буцаана. Функцийг хамгийн ихдээ $q$ удаа дууд. C++ болон Pascal-д массивыг лавлагаагаар дамжуулах боловч шалгагч $r$-ийг өөрчлөхгүй."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба дэд бодлого",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\le n\\le500$, $n-1\\le m\\le n(n-1)/2$. Бүх $0\\le i<m$-д $0\\le u[i],v[i]<n$ ба $u[i]\\ne v[i]$. Ижил хоёр хотыг холбосон давхар зам байхгүй. Бүх замаар аль ч хоёр хотын хооронд хүрч болно. Хааны замууд алтан олонлог болох ба асуулт бүрд өгсөн замууд ч алтан олонлог байх ёстой."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл",
         "Асуултын дээд тоо"
        ],
        "rows": [
         [
          "1",
          "13",
          "$n\\le7$",
          "$30\\,000$"
         ],
         [
          "2",
          "17",
          "$n\\le50$",
          "$30\\,000$"
         ],
         [
          "3",
          "21",
          "$n\\le240$",
          "$30\\,000$"
         ],
         [
          "4",
          "19",
          "Аль ч хоёр хот шууд замаар холбогдоно.",
          "$12\\,000$"
         ],
         [
          "5",
          "30",
          "Нэмэлт нөхцөлгүй.",
          "$8000$"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлага",
      "blocks": [
       {
        "type": "p",
        "text": "Жишээнд $4$ хот, $6$ замтай. $0$-ээс $5$ хүртэлх замууд харгалзан $(0,1),(0,2),(0,3),(1,2),(1,3),(2,3)$ хотуудыг холбоно. Хааны замуудын дугаар $0,1,5$ гэж үзье. Алтан олонлог бүр гурван замтай."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага эсвэл утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "find_roads(4, [0,0,0,1,1,2], [1,2,3,2,3,3])"
         ],
         [
          "grader",
          "call",
          "count_common_roads([0,1,2])"
         ],
         [
          "grader",
          "return",
          "2"
         ],
         [
          "grader",
          "call",
          "count_common_roads([5,1,0])"
         ],
         [
          "grader",
          "return",
          "3"
         ],
         [
          "program",
          "return",
          "[5,1,0]"
         ]
        ]
       },
       {
        "type": "p",
        "text": "Эхний асуултад $0,1$ дугаартай хоёр зам таарна. Хоёр дахь асуултад гурвуулаа таарсан тул $[5,1,0]$ эсвэл тэдгээр дугаарын өөр дарааллыг буцааж болно."
       },
       {
        "type": "p",
        "text": "$[0,1]$ нь хоёрхон замтай учир асуултад өгч болохгүй. $[0,1,3]$ гурван замтай ч $3$ хот хүрэх зам байхгүй тул бас буруу."
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд $n,m$, дараагийн $m$ мөрд дугаарын дарааллаар $u[i],v[i]$, эцсийн мөрд хааны $n-1$ замын дугаар өгөгдөнө. Локал шалгагч дуудлага $30\\,000$-аас хэтрээгүй, буцаасан хааны замууд зөв бол YES, эсрэг тохиолдолд NO гэж хэвлэнэ."
       },
       {
        "type": "p",
        "text": "Локал шалгагч $r$ нь алтан олонлог болохыг бүрэн шалгахгүй. Албан ёсны шалгалтад алтан олонлог биш асуулт Wrong Answer болно."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4 6\n0 1\n0 2\n0 3\n1 2\n1 3\n2 3\n0 1 5\n"
       },
       {
        "type": "code",
        "language": "Output",
        "text": "YES\n"
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Simurgh, IOI 2017-ийн хоёр дахь өдөр. Зохиогч: Saeed Seddighin (Иран). Архивт CC BY 3.0 лицензээр нийтэлсэн. Erdene Club хоёр хэлний нөхцөлийг вебд зориулан найруулж, Razieh Karamzadeh-ийн эх зургийг замын жагсаалт ба дуудлагын хүснэгтээр орлуулсан."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны англи нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi17/contest/day2/simurgh.pdf"
         },
         {
          "label": "Архив дахь монгол нөхцөл",
          "url": "https://ioi.te.lv/locations/ioi17/contest/day2/simurgh/simurgh-MNG.pdf"
         },
         {
          "label": "Тэмцээний архив ба зохиогч",
          "url": "https://ioi.te.lv/locations/ioi17/contest/"
         },
         {
          "label": "CC BY 3.0 лиценз",
          "url": "https://creativecommons.org/licenses/by/3.0/"
         },
         {
          "label": "oj.uz дээр илгээх",
          "url": "https://oj.uz/problem/view/IOI17_simurgh"
         },
         {
          "label": "oj.uz-ийн жишээ шалгагчийн багц",
          "url": "https://static.oj.uz/problem/4855413b3f29f06d818d76edb12ae646/attachment/41ab618670a1c72866caac063958df21c17b7de3ad7e0b9126e7317e4adb81cd/public.zip"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Simurgh",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "In a Persian legend, Zal seeks to marry Rudaba, the princess of Kabul. Her father challenges him to identify the roads used by the royal family."
         },
         {
          "type": "p",
          "text": "Zal's map gives $n$ cities, numbered from $0$ to $n-1$, and $m$ bidirectional roads, numbered from $0$ to $m-1$. Each road joins distinct cities and at most one road directly connects a given pair. The map does not identify the royal roads."
         },
         {
          "type": "p",
          "text": "A golden set consists of exactly $n-1$ roads and connects all cities using only those roads. In graph terms it is a spanning tree. The royal roads form a golden set. Simurgh can tell you how many roads of a golden set you propose are royal. Identify all royal roads in at most $q$ queries."
         }
        ]
       },
       {
        "title": "Your function",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "std::vector<int> find_roads(int n, std::vector<int> u, std::vector<int> v);"
         },
         {
          "type": "p",
          "text": "$n$ is the number of cities. Arrays $u$ and $v$ each have $m$ entries, and road $i$ links cities $u[i]$ and $v[i]$. Return $n-1$ road indices, listing exactly the royal roads in any order."
         }
        ]
       },
       {
        "title": "Grader function",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "int count_common_roads(const std::vector<int>& r);"
         },
         {
          "type": "p",
          "text": "Pass the indices of $n-1$ roads forming a golden set in $r$, in any order. The grader returns how many of them are royal. Make at most $q$ calls. In C++ and Pascal the argument is passed by reference, but the grader does not modify it."
         }
        ]
       },
       {
        "title": "Limits and subtasks",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\le n\\le500$ and $n-1\\le m\\le n(n-1)/2$. For every $0\\le i<m$, both endpoints are in $[0,n-1]$ with $u[i]\\ne v[i]$. There are no parallel roads. The full network is connected. Both the hidden royal set and every queried set must be golden."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional condition",
           "Query limit"
          ],
          "rows": [
           [
            "1",
            "13",
            "$n\\le7$",
            "$30\\,000$"
           ],
           [
            "2",
            "17",
            "$n\\le50$",
            "$30\\,000$"
           ],
           [
            "3",
            "21",
            "$n\\le240$",
            "$30\\,000$"
           ],
           [
            "4",
            "19",
            "There is a road between every pair of cities.",
            "$12\\,000$"
           ],
           [
            "5",
            "30",
            "No additional condition.",
            "$8000$"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: function calls",
        "blocks": [
         {
          "type": "p",
          "text": "The example has $4$ cities and $6$ roads. Roads $0$ through $5$ link $(0,1),(0,2),(0,3),(1,2),(1,3),(2,3)$, respectively. Suppose the hidden royal road indices are $0,1,5$. A golden set here has three roads."
         },
         {
          "type": "table",
          "headers": [
           "Function owner",
           "Event",
           "Call or value"
          ],
          "rows": [
           [
            "program",
            "call",
            "find_roads(4, [0,0,0,1,1,2], [1,2,3,2,3,3])"
           ],
           [
            "grader",
            "call",
            "count_common_roads([0,1,2])"
           ],
           [
            "grader",
            "return",
            "2"
           ],
           [
            "grader",
            "call",
            "count_common_roads([5,1,0])"
           ],
           [
            "grader",
            "return",
            "3"
           ],
           [
            "program",
            "return",
            "[5,1,0]"
           ]
          ]
         },
         {
          "type": "p",
          "text": "The first query includes royal roads $0$ and $1$. All three roads in the second query are royal, so the return value may be $[5,1,0]$ or any permutation of those indices."
         },
         {
          "type": "p",
          "text": "$[0,1]$ is not a legal query because it has only two roads. $[0,1,3]$ also fails: it has three roads but leaves city $3$ disconnected."
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The input has $n,m$ on the first line, then $m$ lines of road endpoints $u[i],v[i]$ in index order, then the $n-1$ royal road indices on the last line. The local grader reports YES for the correct set within its $30\\,000$ query limit, or NO otherwise."
         },
         {
          "type": "p",
          "text": "The local grader does not fully check that $r$ forms a golden set. The official grader gives Wrong Answer for an invalid set."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4 6\n0 1\n0 2\n0 3\n1 2\n1 3\n2 3\n0 1 5\n"
         },
         {
          "type": "code",
          "language": "Output",
          "text": "YES\n"
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Simurgh, IOI 2017 Day 2. Author: Saeed Seddighin (Iran). The archive releases the task under CC BY 3.0. The Erdene Club edition adapts the English and Mongolian text and replaces the original illustrations by Razieh Karamzadeh with a road list and function trace."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English statement",
            "url": "https://ioi.te.lv/locations/ioi17/contest/day2/simurgh.pdf"
           },
           {
            "label": "Archived Mongolian statement",
            "url": "https://ioi.te.lv/locations/ioi17/contest/day2/simurgh/simurgh-MNG.pdf"
           },
           {
            "label": "Contest archive and attribution",
            "url": "https://ioi.te.lv/locations/ioi17/contest/"
           },
           {
            "label": "CC BY 3.0 license",
            "url": "https://creativecommons.org/licenses/by/3.0/"
           },
           {
            "label": "Submit on oj.uz",
            "url": "https://oj.uz/problem/view/IOI17_simurgh"
           },
           {
            "label": "oj.uz sample grader package",
            "url": "https://static.oj.uz/problem/4855413b3f29f06d818d76edb12ae646/attachment/41ab618670a1c72866caac063958df21c17b7de3ad7e0b9126e7317e4adb81cd/public.zip"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://ioi.te.lv/locations/ioi17/contest/day2/simurgh.pdf",
    "sourceSha256": "25091fc6a44a3e0a8f48929f40c305be57a48df6f2fb8efed548939245fcbb73",
    "rightsBasis": "licensed",
    "rightsReference": "https://ioi.te.lv/locations/ioi17/contest/",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "IOI17_simurgh",
   "tags": [
    "interactive",
    "graphs",
    "spanning trees",
    "usaco guide",
    "trees"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Very Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI17_simurgh",
   "simurgh",
   "ioi17p5"
  ],
  "stage": "Olympiad extension",
  "reason": "Өөрийн сонгосон бүрхэгч мод нууц модтой хэдэн ирмэгээр давхцаж байгааг асууж, нууц модыг сэргээнэ.",
  "reasonEn": "Recover a hidden spanning tree by querying how many edges it shares with a proposed spanning tree.",
  "inLesson": true
 },
 {
  "body": {
   "source": "JOI",
   "ref": "JOI19_transportations",
   "title": "Two Transportations",
   "url": "https://oj.uz/problem/view/JOI19_transportations",
   "rating": 2800,
   "statement": {
    "id": "statement-joi19-transportations",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "title": "Тээврийн хоёр сүлжээ",
    "exampleMode": "grader-api-v1",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Улсын $N$ хотыг $0$-ээс $N-1$ хүртэл дугаарлажээ. $i$-р төмөр зам нь $U_i$, $V_i$ хотыг хоёр чиглэлд холбох ба түүгээр зорчих үнэ $C_i$. $j$-р автобусны шугам нь $S_j$, $T_j$ хотыг хоёр чиглэлд холбох ба үнэ нь $D_j$. Хос хот бүрийн хооронд төрөл тус бүрээс хамгийн ихдээ нэг шугам байна. Нэг хос хотыг төмөр зам, автобус хоёулаа холбож болно. Хоёр сүлжээг хамтад нь ашиглавал аль ч хотод хүрнэ."
       },
       {
        "type": "p",
        "text": "Азер зөвхөн төмөр замын, Байжан зөвхөн автобусны шугамуудыг мэднэ. Тэдний тус бүрд нэг программ бич. Хоёр программ хоорондоо зөвхөн битээр мэдээлэл солилцоно. Хоёр талын илгээсэн битийн нийлбэр $58{,}000$-аас хэтрэхгүй. Азер $0$-р хотоос хот бүрд хүрэх хамгийн бага нийт үнийг олох ёстой. Нэг замд аль ч төрлийн шугамыг ашиглаж болно."
       }
      ]
     },
     {
      "title": "Хэрэгжүүлэх функцүүд",
      "blocks": [
       {
        "type": "p",
        "text": "Azer.h-г оруулсан Azer.cpp, Baijan.h-г оруулсан Baijan.cpp гэсэн хоёр файл илгээ. Azer.cpp-д дараах функцүүдийг хэрэгжүүл:"
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void InitA(int N, int A, std::vector<int> U, std::vector<int> V, std::vector<int> C);\nvoid ReceiveA(bool x);\nstd::vector<int> Answer();"
       },
       {
        "type": "p",
        "text": "Эхэнд InitA-г нэг удаа дуудна. $A$ урттай гурван вектор нь төмөр зам тус бүрийн хоёр үзүүр, үнийг өгнө. Байжанаас нэг бит ирэх бүрд ReceiveA дуудагдана. Бүх битийг хүргэсний дараа Answer нэг удаа дуудагдана. $N$ урттай $Z$ вектор буцаах ба $Z[k]$ нь $0$-оос $k$ хот хүртэлх хамгийн бага үнэ байна. $Z[0]=0$."
       },
       {
        "type": "p",
        "text": "Baijan.cpp-д дараах функцүүдийг хэрэгжүүл:"
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void InitB(int N, int B, std::vector<int> S, std::vector<int> T, std::vector<int> D);\nvoid ReceiveB(bool y);"
       },
       {
        "type": "p",
        "text": "Эхэнд InitB-г нэг удаа дуудна. $B$ урттай гурван вектор нь автобусны шугам тус бүрийн хоёр үзүүр, үнийг өгнө. Азераас нэг бит ирэх бүрд ReceiveB дуудагдана."
       }
      ]
     },
     {
      "title": "Харилцах дүрэм",
      "blocks": [
       {
        "type": "p",
        "text": "Азер Байжанд нэг бит илгээхийн тулд SendA(y)-г, Байжан Азерт нэг бит илгээхийн тулд SendB(x)-г дуудна. Аль аль нь утга буцаахгүй. Хоёр талд true нь 1, false нь 0 гэсэн утгатай."
       },
       {
        "type": "p",
        "text": "Шалгагч эхлээд InitA, InitB-г ажиллуулна. Илгээсэн битүүд чиглэл тус бүрийн дараалалд нэмэгдэнэ. Дараа нь шалгагч хоосон биш дарааллаас хамгийн түрүүнд нэмэгдсэн битийг авч, хүлээн авах функцийг дуудна. Илгээсэн хариу нөгөө дарааллын сүүлд нэмэгдэнэ. Хоёулаа хоосон биш бол аль дарааллаас эхэлж авах нь тогтмол биш. Хоёулаа хоосормогц Answer дуудагдана."
       },
       {
        "type": "p",
        "text": "Хоёр тал тусдаа процессод ажиллана. Глобал төлөв хуваалцах, стандарт оролт/гаралт ашиглах, файлаар мэдээлэл дамжуулахыг хориглоно. Алдаа шалгах мэдээллийг стандарт алдааны урсгалд бичиж болно. Локал шалгагчтай хамт хөрвүүлэхэд нэр зөрөхөөс сэргийлж дотоод глобал хувьсагч, функцүүдээ нэргүй namespace-д байрлуул."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба дэд бодлого",
      "blocks": [
       {
        "type": "p",
        "text": "$1\\le N\\le 2000$, $0\\le A,B\\le500\\,000$. Шугамын үзүүрүүд нь ялгаатай, хүчинтэй хотын дугаар байна. Дээрх давхцалгүй болон холбоост байх нөхцөл биелнэ. Үнэ бүр 1–500 хоорондох бүхэл тоо. $58{,}000$-аас олон бит илгээвэл Wrong Answer [2], буруу урттай вектор буцаавал Wrong Answer [1] гарна."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "6",
          "$A=0$"
         ],
         [
          "2",
          "8",
          "$B\\le 1000$"
         ],
         [
          "3",
          "8",
          "$A+B=N-1$"
         ],
         [
          "4",
          "38",
          "$N\\le900$"
         ],
         [
          "5",
          "14",
          "$N\\le1100$"
         ],
         [
          "6",
          "10",
          "$N\\le1400$"
         ],
         [
          "7",
          "16",
          "Байхгүй"
         ]
        ]
       }
      ]
     },
     {
      "title": "Функцийн дуудлагын жишээ",
      "blocks": [
       {
        "type": "p",
        "text": "Эх нөхцөлд өгсөн функцийн дуудлагын нэг боломжит дарааллыг энд үзүүлэв. Утга буцаадаггүй функцийн дуусалтыг void гэж тэмдэглэв. Гурван илгээх дуудлага битийг дараалалд нэмээд, гурван хүлээн авах дуудлага хүргэнэ. Энэ жишээний хамгийн бага үнүүд 0, 6, 9, 7."
       },
       {
        "type": "table",
        "headers": [
         "Функцийг гүйцэтгэх тал",
         "Үйлдэл",
         "Дуудлага эсвэл буцаасан утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "InitA(4, 3, {0,2,2}, {1,1,0}, {6,4,10})"
         ],
         [
          "grader",
          "call",
          "SendA(true)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "grader",
          "call",
          "SendA(false)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "program",
          "return",
          "void"
         ],
         [
          "program",
          "call",
          "InitB(4, 4, {1,3,3,3}, {2,1,2,0}, {3,1,3,7})"
         ],
         [
          "program",
          "return",
          "void"
         ],
         [
          "program",
          "call",
          "ReceiveB(true)"
         ],
         [
          "grader",
          "call",
          "SendB(true)"
         ],
         [
          "grader",
          "return",
          "void"
         ],
         [
          "program",
          "return",
          "void"
         ],
         [
          "program",
          "call",
          "ReceiveA(true)"
         ],
         [
          "program",
          "return",
          "void"
         ],
         [
          "program",
          "call",
          "ReceiveB(false)"
         ],
         [
          "program",
          "return",
          "void"
         ],
         [
          "program",
          "call",
          "Answer()"
         ],
         [
          "program",
          "return",
          "{0,6,9,7}"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Тархсан header файлуудтай хамт локал шалгагчийг ингэж хөрвүүлнэ:"
       },
       {
        "type": "code",
        "language": "Text",
        "text": "g++ -std=gnu++14 -O2 -o grader grader.cpp Azer.cpp Baijan.cpp"
       },
       {
        "type": "p",
        "text": "Локал шалгагч нэг процесст ажиллана. Эхний мөрд $N$, $A$, $B$; дараагийн $A$ мөрд төмөр замын $U_i,V_i,C_i$; эцсийн $B$ мөрд автобусны $S_j,T_j,D_j$ өгнө. Эдгээрийг таны функцүүд биш, локал шалгагч өөрөө уншина."
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4 3 4\n0 1 6\n2 1 4\n2 0 10\n1 2 3\n3 1 1\n3 2 3\n3 0 7"
       },
       {
        "type": "p",
        "text": "Албан жишээний дуудлагуудын дараах стандарт гаралт доор байна. Нийт гурван бит илгээсэн тул шалгагч алдааны урсгалд Accepted: 3 гэж бичнэ. Локал шалгагч үнүүд үнэхээр хамгийн бага эсэхийг шалгахгүй. Дээрх алдааны үед нийтлэгдсэн grader.cpp хариуны оронд Wrong Answer [1] эсвэл [2] хэвлэнэ."
       },
       {
        "type": "code",
        "language": "Output",
        "text": "0\n6\n9\n7"
       }
      ]
     },
     {
      "title": "Эх сурвалж",
      "blocks": [
       {
        "type": "p",
        "text": "Эх сурвалж: Японы мэдээлэл зүйн олимпиадын хороо, JOI 2018/2019 хаврын бэлтгэлийн 2-р өдөр. Бодлогыг санал болгосон: 保坂結. Erdene Club вебэд тохируулан найруулж, монгол хэлээр орчуулсан. Энэхүү хувилбар мөн CC BY-SA 4.0 лицензтэй."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Англи эх нөхцөл",
          "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/day2/transportations-en.pdf"
         },
         {
          "label": "Тэмцээний архив ба зохиогчийн тэмдэглэл",
          "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/index.html"
         },
         {
          "label": "JOI-ийн дахин ашиглах нөхцөл",
          "url": "https://www2.ioi-jp.org/joi/task_license.html"
         },
         {
          "label": "CC BY-SA 4.0",
          "url": "https://creativecommons.org/licenses/by-sa/4.0/"
         },
         {
          "label": "Албан ёсны локал шалгагч",
          "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/day2/transportations-dist.zip"
         },
         {
          "label": "oj.uz дээр илгээх",
          "url": "https://oj.uz/problem/view/JOI19_transportations"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Two Transportations",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "A country has $N$ cities indexed from $0$ to $N-1$. Railway $i$ is a two-way link between $U_i$ and $V_i$ with fare $C_i$. Bus line $j$ is a two-way link between $S_j$ and $T_j$ with fare $D_j$. There is at most one link of each type for an unordered pair of cities. The same pair can have both a railway and a bus line. Together, the two networks connect every city."
         },
         {
          "type": "p",
          "text": "Azer knows only the railway network; Baijan knows only the bus network. Implement one program for each. The two programs may exchange individual bits, no more than $58{,}000$ in total. Using either type of link along a route, Azer must find the minimum total fare from city $0$ to every city."
         }
        ]
       },
       {
        "title": "Functions to implement",
        "blocks": [
         {
          "type": "p",
          "text": "Submit Azer.cpp with Azer.h and Baijan.cpp with Baijan.h. The following functions belong in Azer.cpp:"
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void InitA(int N, int A, std::vector<int> U, std::vector<int> V, std::vector<int> C);\nvoid ReceiveA(bool x);\nstd::vector<int> Answer();"
         },
         {
          "type": "p",
          "text": "InitA is called once at the start. The three vectors of length $A$ give the rail endpoints and fares. ReceiveA is called with each bit delivered from Baijan. Answer is called once after all messages are delivered; it must return a vector $Z$ of length $N$ with $Z[k]$ equal to the minimum fare from $0$ to $k$, including $Z[0]=0$."
         },
         {
          "type": "p",
          "text": "The following functions belong in Baijan.cpp:"
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void InitB(int N, int B, std::vector<int> S, std::vector<int> T, std::vector<int> D);\nvoid ReceiveB(bool y);"
         },
         {
          "type": "p",
          "text": "InitB is called once at the start. The three vectors of length $B$ give the bus endpoints and fares. ReceiveB is called with each bit delivered from Azer."
         }
        ]
       },
       {
        "title": "Communication protocol",
        "blocks": [
         {
          "type": "p",
          "text": "Azer calls SendA(y) to send one bit to Baijan; Baijan calls SendB(x) to send one bit to Azer. Both callbacks return void. For either side, true means 1 and false means 0."
         },
         {
          "type": "p",
          "text": "The grader starts by calling InitA and InitB. Outgoing bits enter a FIFO queue for their direction. After initialization, the grader takes the oldest bit from a nonempty queue and calls the receiving function; a reply is placed at the back of the other queue. If both queues contain bits, either can be served first. Answer runs as soon as both queues are empty."
         },
         {
          "type": "p",
          "text": "The two sides run in separate processes and cannot share global state, use standard input/output, or exchange information through files. You may write debug output to standard error. Put private functions and globals in unnamed namespaces to avoid collisions when compiling with the official local grader."
         }
        ]
       },
       {
        "title": "Constraints and subtasks",
        "blocks": [
         {
          "type": "p",
          "text": "$1\\le N\\le 2000$, $0\\le A,B\\le500\\,000$. Endpoints are valid city indices and differ on each link. The uniqueness and connectivity guarantees above hold. All fares are integers from 1 to 500. Sending more than $58{,}000$ bits yields Wrong Answer [2]; returning a vector of the wrong length yields Wrong Answer [1]."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional constraint"
          ],
          "rows": [
           [
            "1",
            "6",
            "$A=0$"
           ],
           [
            "2",
            "8",
            "$B\\le 1000$"
           ],
           [
            "3",
            "8",
            "$A+B=N-1$"
           ],
           [
            "4",
            "38",
            "$N\\le900$"
           ],
           [
            "5",
            "14",
            "$N\\le1100$"
           ],
           [
            "6",
            "10",
            "$N\\le1400$"
           ],
           [
            "7",
            "16",
            "None"
           ]
          ]
         }
        ]
       },
       {
        "title": "Native function-call sample",
        "blocks": [
         {
          "type": "p",
          "text": "The official sample shows one possible sequence of API calls. The table notes completion of void functions without adding any returned data. The three send calls enqueue bits; the three receive calls deliver them. In this example the best fares are 0, 6, 9, and 7."
         },
         {
          "type": "table",
          "headers": [
           "Function runs in",
           "Event",
           "Call or returned value"
          ],
          "rows": [
           [
            "program",
            "call",
            "InitA(4, 3, {0,2,2}, {1,1,0}, {6,4,10})"
           ],
           [
            "grader",
            "call",
            "SendA(true)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "grader",
            "call",
            "SendA(false)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "program",
            "return",
            "void"
           ],
           [
            "program",
            "call",
            "InitB(4, 4, {1,3,3,3}, {2,1,2,0}, {3,1,3,7})"
           ],
           [
            "program",
            "return",
            "void"
           ],
           [
            "program",
            "call",
            "ReceiveB(true)"
           ],
           [
            "grader",
            "call",
            "SendB(true)"
           ],
           [
            "grader",
            "return",
            "void"
           ],
           [
            "program",
            "return",
            "void"
           ],
           [
            "program",
            "call",
            "ReceiveA(true)"
           ],
           [
            "program",
            "return",
            "void"
           ],
           [
            "program",
            "call",
            "ReceiveB(false)"
           ],
           [
            "program",
            "return",
            "void"
           ],
           [
            "program",
            "call",
            "Answer()"
           ],
           [
            "program",
            "return",
            "{0,6,9,7}"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "Build the local grader with the distributed headers:"
         },
         {
          "type": "code",
          "language": "Text",
          "text": "g++ -std=gnu++14 -O2 -o grader grader.cpp Azer.cpp Baijan.cpp"
         },
         {
          "type": "p",
          "text": "The local grader is a single process. It reads $N$, $A$, $B$ on the first line, then the $A$ rail triples $U_i,V_i,C_i$, then the $B$ bus triples $S_j,T_j,D_j$. These are input to the sample grader only, not to the submitted functions."
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4 3 4\n0 1 6\n2 1 4\n2 0 10\n1 2 3\n3 1 1\n3 2 3\n3 0 7"
         },
         {
          "type": "p",
          "text": "For the official sample communication, stdout contains the following answer. The grader reports Accepted: 3 to stderr, meaning three bits were sent. The local grader does not verify that the fares are optimal. The published grader.cpp prints Wrong Answer [1] or [2] instead of an answer on those errors."
         },
         {
          "type": "code",
          "language": "Output",
          "text": "0\n6\n9\n7"
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Source: Japanese Olympiad in Informatics committee, JOI 2018/2019 Spring Training Camp, day 2. Problem proposal: 保坂結. This is an Erdene Club web adaptation with a Mongolian translation, available under the same CC BY-SA 4.0 license."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official English PDF",
            "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/day2/transportations-en.pdf"
           },
           {
            "label": "Contest archive and credit",
            "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/index.html"
           },
           {
            "label": "JOI reuse terms",
            "url": "https://www2.ioi-jp.org/joi/task_license.html"
           },
           {
            "label": "CC BY-SA 4.0",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/"
           },
           {
            "label": "Official local grader",
            "url": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/day2/transportations-dist.zip"
           },
           {
            "label": "Submit on oj.uz",
            "url": "https://oj.uz/problem/view/JOI19_transportations"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www2.ioi-jp.org/camp/2019/2019-sp-tasks/day2/transportations-en.pdf",
    "sourceSha256": "08c8022f2fc82b1fdd428646d5959872b20d384e3767648ace4acb7199cecfe0",
    "rightsBasis": "licensed",
    "rightsReference": "https://www2.ioi-jp.org/joi/task_license.html",
    "license": "CC BY-SA 4.0",
    "attribution": "Japanese Olympiad in Informatics committee; proposal: 保坂結 (JOI 2018/2019 Spring Training Camp, day 2)",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "JOI19_transportations",
   "tags": [
    "communication",
    "interactive",
    "graphs",
    "shortest paths",
    "usaco guide"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "JOI19_transportations",
   "transportations",
   "JOISC19_transportations"
  ],
  "stage": "Challenge",
  "reason": "Тээврийн хоёр тусдаа сүлжээний мэдээллийг битээр солилцож, нийлмэл графын хамгийн богино зайнуудыг олно.",
  "reasonEn": "Exchange bits between programs that know different transportation networks to compute shortest paths in the combined graph.",
  "inLesson": true
 },
 {
  "body": {
   "source": "JOI",
   "ref": "JOI14_shiritori",
   "title": "Kanji Shiritori",
   "url": "https://qoj.ac/problem/1407",
   "rating": 3200,
   "statement": {
    "id": "statement-joi14-shiritori",
    "levelKey": "advanced",
    "order": 1,
    "category": "Problem statement",
    "exampleMode": "grader-api-v1",
    "title": "Ханзны үгийн хэлхээ",
    "sections": [
     {
      "title": "Бодлогын нөхцөл",
      "blocks": [
       {
        "type": "p",
        "text": "Анна, Бруно хоёр $0$-ээс $N-1$ хүртэл дугаарласан $N$ ханз, $0$-ээс $M-1$ хүртэл дугаарласан $M$ үг мэднэ. $i$-р үг $A_i$ ханзаар эхэлж, $B_i$ ханзаар төгсөнө; бичихэд $C_i$ хугацаа шаардана. Үг бүр өөр ханзаар эхэлж, төгсдөг бөгөөд $(A_i,B_i)$ эрэмбэтэй хос давхцахгүй."
       },
       {
        "type": "p",
        "text": "Үгийн хэлхээнд өмнөх үгийн сүүлийн ханз дараагийн үгийн эхний ханзтай тэнцэнэ. Жишээ нь 報告書 → 書体 → 体感 → 感情 хэлхээ 報-оор эхэлж, 情-оор төгсөнө. $j$-р асуултад $S_j$-ээр эхэлж, $T_j$-ээр төгсөх, бичих нийт хугацаа хамгийн бага хэлхээг ол. Олон оновчтой хэлхээ байвал алийг нь ч өгч болно."
       },
       {
        "type": "p",
        "text": "Бруно $U_0,\\ldots,U_{K-1}$ дугаартай $K$ үгийн хугацааг мартсан. Эдгээр үг бүгд ижил ханзаар эхэлнэ. Анна бүх хугацааг мэдэж, Брунод битийн дараалал дамжуулна. Бруно бүх асуултад зөв хариулах ёстой; Анна аль болох цөөн бит илгээнэ."
       }
      ]
     },
     {
      "title": "Анна: бит илгээх",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Anna(int N, int M, int A[], int B[], long long C[], int Q, int S[], int T[], int K, int U[]);"
       },
       {
        "type": "p",
        "text": "Энэ функц эхэнд нэг удаа дуудагдана. $N$ нь ханзны тоо, $M$ нь үгийн тоо. $A$, $B$, $C$ нь $M$ урттай үгийн эхний ханз, сүүлийн ханз болон бичих хугацааны массивууд. $Q$ нь асуултын тоо; $S$, $T$ нь асуулт бүрийн эхлэл, төгсгөлийн ханз бүхий $Q$ урттай массивууд. $U$ нь хугацаа нь Брунод мэдэгдэхгүй $K$ үгийн дугаарыг агуулна."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void Tap(int x);"
       },
       {
        "type": "p",
        "text": "`Tap(x)` дуудах бүрд Брунод $x$ бит илгээнэ. $x$ зөвхөн $0$ эсвэл $1$ байж болно. Нэг тестэд $1000$-аас олон удаа дуудаж болохгүй; дэд бодлого үүнээс хатуу хязгаартай байж болно."
       }
      ]
     },
     {
      "title": "Бруно: хэлхээг хариулах",
      "blocks": [
       {
        "type": "code",
        "language": "cpp",
        "text": "void Bruno(int N, int M, int A[], int B[], long long C[], int Q, int S[], int T[], int K, int U[], int L, int X[]);"
       },
       {
        "type": "p",
        "text": "Аннагийн дараа тусдаа процесс энэ функцийг нэг удаа дуудна. Ижил параметрүүдээс $C$ л өөр: $M$ утгын дотор $U$-д байгаа үгийн хугацаа бүр $-1$ байна. $X$ нь Аннагийн илгээсэн $L$ битийг илгээсэн дарааллаар агуулна. Япон эхийн Бруногийн $C$-ийн уртыг $N$ гэж бичсэн хэсэг нь хэвлэлийн алдаа: жишээ болон тараасан шалгагч хоёул $M$ утга хэрэглэдэг."
       },
       {
        "type": "code",
        "language": "cpp",
        "text": "void Answer(int w);"
       },
       {
        "type": "p",
        "text": "Асуултуудыг $0$-ээс $Q-1$ хүртэлх дарааллаар хариул. Асуулт бүрийн сонгосон хэлхээний үг бүрд дарааллаар нь `Answer(w)` дууд ($0\\le w<M$). Хэлхээ бүрийн төгсгөлд `Answer(-1)` дууд. Сүүлийн тусгаарлагчийн дараа дахин дуудаж болохгүй."
       },
       {
        "type": "p",
        "text": "Анхны тэмцээн ижил хэлээр Anna.c ба Bruno.c, эсвэл Anna.cpp ба Bruno.cpp гэсэн хоёр файл шаарддаг. Дотоод функц, глобал хувьсагчаа static гэж зарла. Жинхэнэ шалгалтад хоёр тусдаа процесс ажилладаг тул глобал утга дамжихгүй. Стандарт оролт, гаралт болон файл ашиглан харилцаж болохгүй. QOJ-д тухайн шүүгчийн илгээлтийн загварыг дага. AtCoder-ийн хувилбар kanji.h оруулаад хоёр функцийг нэг файлд өгөхийг шаарддаг."
       }
      ]
     },
     {
      "title": "Хязгаарлалт ба оноо",
      "blocks": [
       {
        "type": "p",
        "text": "$2\\le N\\le300$, $1\\le M\\le N(N-1)$, $1\\le C_i\\le10^{16}<2^{54}$, $1\\le Q\\le60$, $1\\le K\\le5$. $A_i,B_i,S_j,T_j$ бүгд $[0,N-1]$ завсарт; $A_i\\ne B_i$, $S_j\\ne T_j$. Үгийн хосууд хоорондоо ялгаатай, асуултын хосууд мөн хоорондоо ялгаатай. Асуулт бүрд хэлхээ оршино. $U_k$ нь $[0,M-1]$ завсарт, $U$-ийн дугаарууд ялгаатай бөгөөд $A_{U_0}=\\cdots=A_{U_{K-1}}$."
       },
       {
        "type": "table",
        "headers": [
         "Дэд бодлого",
         "Оноо",
         "Нэмэлт нөхцөл"
        ],
        "rows": [
         [
          "1",
          "10",
          "$Q\\le10$. Асуулт бүрд 10-аас олонгүй үгтэй оновчтой хэлхээ оршино. Tap ≤ 1000."
         ],
         [
          "2",
          "22",
          "Tap ≤ 180."
         ],
         [
          "3",
          "8",
          "Tap ≤ 160."
         ],
         [
          "4",
          "40",
          "Tap ≤ 90."
         ],
         [
          "5",
          "20 хүртэл",
          "Доорх томьёогоор."
         ]
        ]
       },
       {
        "type": "p",
        "text": "5-р дэд бодлогод $L$ нь тухайн дэд бодлогын бүх тест дэх `Tap` дуудлагын тооны хамгийн их утга."
       },
       {
        "type": "table",
        "headers": [
         "Хамгийн их битийн тоо",
         "Оноо"
        ],
        "rows": [
         [
          "$L\\le64$",
          "20"
         ],
         [
          "$64<L<90$",
          "$\\left\\lfloor20\\left(\\frac{90-L}{26}\\right)^2\\right\\rfloor$"
         ],
         [
          "$90\\le L$",
          "0"
         ]
        ]
       }
      ]
     },
     {
      "title": "Жишээ: функцийн дуудлагууд",
      "blocks": [
       {
        "type": "p",
        "text": "Албан ёсны жишээнд 3 асуултын хариуны үгийн дугаарууд нь [4], [2], [1,0]; бодит хугацаа нь 50, 30, 30. Аннагийн үзүүлсэн битийн дараалал нь ерөнхий тохиолдлын зөв стратеги биш."
       },
       {
        "type": "table",
        "headers": [
         "Ажиллуулах тал",
         "Үйлдэл",
         "Дуудлага / утга"
        ],
        "rows": [
         [
          "program",
          "call",
          "Anna(4,5,[2,0,3,0,3],[1,2,1,1,0],[10,20,30,40,50],3,[3,3,0],[0,1,1],2,[1,3])"
         ],
         [
          "grader",
          "call",
          "Tap(0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Tap(0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Tap(1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Tap(0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ],
         [
          "program",
          "call",
          "Bruno(4,5,[2,0,3,0,3],[1,2,1,1,0],[10,-1,30,-1,50],3,[3,3,0],[0,1,1],2,[1,3],4,[0,0,1,0])"
         ],
         [
          "grader",
          "call",
          "Answer(4)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(-1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(2)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(-1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(0)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "grader",
          "call",
          "Answer(-1)"
         ],
         [
          "grader",
          "return",
          "(none)"
         ],
         [
          "program",
          "return",
          "(none)"
         ]
        ]
       }
      ]
     },
     {
      "title": "Локал жишээ шалгагч",
      "blocks": [
       {
        "type": "p",
        "text": "Эхний мөрд `N M Q K`. Дараа нь $M$ мөрд `A[i] B[i] C[i]`, $Q$ мөрд `S[j] T[j] Z[j]`, эцэст нь $K$ мөрд `U[k]` байна. $Z[j]$ нь шалгагчид хэрэгтэй хамгийн бага хугацаа болохоос танай функцийн параметр биш. Локал шалгагч нэг процесс ашигладаг; зөв бол илгээсэн битийн тоог, буруу бол алдааны кодыг хэвлэнэ."
       },
       {
        "type": "code",
        "language": "Text",
        "text": "g++ -O2 grader.cpp Anna.cpp Bruno.cpp -o grader"
       },
       {
        "type": "code",
        "language": "Input",
        "text": "4 5 3 2\n2 1 10\n0 2 20\n3 1 30\n0 1 40\n3 0 50\n3 0 50\n3 1 30\n0 1 30\n1\n3"
       },
       {
        "type": "code",
        "language": "Output",
        "text": "Accepted : L = 4"
       }
      ]
     },
     {
      "title": "Шалгагчийн алдааны кодууд",
      "blocks": [
       {
        "type": "table",
        "headers": [
         "Код",
         "Шалтгаан"
        ],
        "rows": [
         [
          "1",
          "Tap-д 0, 1-ээс өөр утга өгсөн."
         ],
         [
          "2",
          "Tap-ийг 1000-аас олон удаа дуудсан."
         ],
         [
          "3",
          "Answer-д хүчингүй үгийн дугаар буюу тусгаарлагч өгсөн."
         ],
         [
          "4",
          "Q дахь тусгаарлагчийн дараа Answer-ийг дахин дуудсан."
         ],
         [
          "5",
          "Тусгаарлагчийн тоо Q-ээс цөөн."
         ],
         [
          "6",
          "Асуултад хоосон хэлхээгээр хариулсан."
         ],
         [
          "7",
          "Хөрш хоёр үг зөв залгагдаагүй."
         ],
         [
          "8",
          "Хэлхээний эхний эсвэл сүүлийн ханз шаардлагатай ханз биш."
         ],
         [
          "9",
          "Хэлхээний нийт хугацаа хамгийн бага биш."
         ]
        ]
       }
      ]
     },
     {
      "title": "Эх сурвалж ба лиценз",
      "blocks": [
       {
        "type": "p",
        "text": "Японы мэдээлэл зүйн олимпиадын хороо, JOI 2013/2014 хаврын бэлтгэл, 4-р өдрийн бодлого. Erdene Club япон эхийг Монгол, Англи хэлээр хөрвүүлж, жишээг функцийн дуудлагын хүснэгтээр үзүүлсэн. Хоёр хувилбар CC BY-SA 4.0 лицензтэй."
       },
       {
        "type": "links",
        "items": [
         {
          "label": "Албан ёсны япон эх",
          "url": "https://www2.ioi-jp.org/camp/2014/2014-sp-tasks/2014-sp-d4.pdf"
         },
         {
          "label": "Зохион байгуулагчийн архив",
          "url": "https://www2.ioi-jp.org/camp/2014/2014-sp-tasks/index.html"
         },
         {
          "label": "JOI-ийн лицензийн журам",
          "url": "https://www2.ioi-jp.org/joi/task_license.html"
         },
         {
          "label": "CC BY-SA 4.0",
          "url": "https://creativecommons.org/licenses/by-sa/4.0/"
         },
         {
          "label": "QOJ шүүгч",
          "url": "https://qoj.ac/problem/1407"
         },
         {
          "label": "AtCoder дахь хувилбар",
          "url": "https://atcoder.jp/contests/joisc2014/tasks/joisc2014_l"
         }
        ]
       }
      ]
     }
    ],
    "translations": {
     "en": {
      "title": "Kanji Shiritori",
      "sections": [
       {
        "title": "Task",
        "blocks": [
         {
          "type": "p",
          "text": "Anna and Bruno know $N$ kanji characters numbered from $0$ to $N-1$ and $M$ words numbered from $0$ to $M-1$. Word $i$ starts at character $A_i$, ends at $B_i$, and takes time $C_i$ to write. No word has the same start and end, and every ordered pair $(A_i,B_i)$ is distinct."
         },
         {
          "type": "p",
          "text": "A word chain joins the last character of each word to the first of the next. For example, 報告書 → 書体 → 体感 → 感情 starts at 報 and ends at 情. For query $j$, give such a chain from $S_j$ to $T_j$ with minimum total writing time. Any optimum is valid."
         },
         {
          "type": "p",
          "text": "Bruno has forgotten the times of the $K$ words indexed by $U_0,\\ldots,U_{K-1}$. All these words start with the same character. Anna knows all word times and can send a sequence of bits. Bruno must answer every query correctly while Anna uses as few bits as possible."
         }
        ]
       },
       {
        "title": "Anna: send bits",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Anna(int N, int M, int A[], int B[], long long C[], int Q, int S[], int T[], int K, int U[]);"
         },
         {
          "type": "p",
          "text": "The grader calls this once at the beginning. $N,M$ are the numbers of characters and words. The arrays $A,B,C$ have length $M$ and give each word’s start, end and time. The arrays $S,T$ have length $Q$ and contain each query’s start and end. The length-$K$ array $U$ lists the words whose times Bruno does not know."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void Tap(int x);"
         },
         {
          "type": "p",
          "text": "Call `Tap(x)` to send one bit $x$, which must be $0$ or $1$. At most $1000$ calls are permitted in a test; some subtasks impose a lower limit."
         }
        ]
       },
       {
        "title": "Bruno: report the word chains",
        "blocks": [
         {
          "type": "code",
          "language": "cpp",
          "text": "void Bruno(int N, int M, int A[], int B[], long long C[], int Q, int S[], int T[], int K, int U[], int L, int X[]);"
         },
         {
          "type": "p",
          "text": "A separate process calls this once after Anna. The shared arguments are unchanged except for $C$: it still has $M$ entries, but every index listed in $U$ has value $-1$. The length-$L$ array $X$ contains Anna’s bits in sending order. The Japanese source’s $N$ for Bruno’s $C$ length is a typo; both the official example and distributed grader use $M$ values."
         },
         {
          "type": "code",
          "language": "cpp",
          "text": "void Answer(int w);"
         },
         {
          "type": "p",
          "text": "Process queries in order from $0$ through $Q-1$. For each, use `Answer(w)` for every word of the chosen chain, in chain order, with $0\\le w<M$. Call `Answer(-1)` after each chain. Do not call it again after the last separator."
         },
         {
          "type": "p",
          "text": "The original contest requires two files in the same language: Anna.c and Bruno.c, or Anna.cpp and Bruno.cpp. Declare internal functions and globals static. Real judging runs two processes, so globals do not transfer data. Do not communicate through standard input, standard output or files. Follow QOJ’s submission template for that judge. The AtCoder edition explicitly uses a single file including kanji.h."
         }
        ]
       },
       {
        "title": "Constraints and scoring",
        "blocks": [
         {
          "type": "p",
          "text": "$2\\le N\\le300$, $1\\le M\\le N(N-1)$, $1\\le C_i\\le10^{16}<2^{54}$, $1\\le Q\\le60$, $1\\le K\\le5$. All $A_i,B_i,S_j,T_j$ are in $[0,N-1]$, with $A_i\\ne B_i$ and $S_j\\ne T_j$. The word pairs are distinct and so are the query pairs. Every query has a chain. The $U_k$ are distinct indices in $[0,M-1]$, with $A_{U_0}=\\cdots=A_{U_{K-1}}$."
         },
         {
          "type": "table",
          "headers": [
           "Subtask",
           "Points",
           "Additional conditions"
          ],
          "rows": [
           [
            "1",
            "10",
            "$Q\\le10$. Every query has an optimum with at most 10 words. Up to 1000 Tap calls."
           ],
           [
            "2",
            "22",
            "Up to 180 Tap calls."
           ],
           [
            "3",
            "8",
            "Up to 160 Tap calls."
           ],
           [
            "4",
            "40",
            "Up to 90 Tap calls."
           ],
           [
            "5",
            "Up to 20",
            "Use the formula below."
           ]
          ]
         },
         {
          "type": "p",
          "text": "For subtask 5 let $L$ be the maximum number of `Tap` calls over its test cases."
         },
         {
          "type": "table",
          "headers": [
           "Maximum bit count",
           "Score"
          ],
          "rows": [
           [
            "$L\\le64$",
            "20"
           ],
           [
            "$64<L<90$",
            "$\\left\\lfloor20\\left(\\frac{90-L}{26}\\right)^2\\right\\rfloor$"
           ],
           [
            "$90\\le L$",
            "0"
           ]
          ]
         }
        ]
       },
       {
        "title": "Example: grader API calls",
        "blocks": [
         {
          "type": "p",
          "text": "The official sample answers the three queries with word ID chains [4], [2], and [1,0] for total times 50, 30, and 30. The example does not prescribe a general encoding."
         },
         {
          "type": "table",
          "headers": [
           "Executing side",
           "Event",
           "Call / value"
          ],
          "rows": [
           [
            "program",
            "call",
            "Anna(4,5,[2,0,3,0,3],[1,2,1,1,0],[10,20,30,40,50],3,[3,3,0],[0,1,1],2,[1,3])"
           ],
           [
            "grader",
            "call",
            "Tap(0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Tap(0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Tap(1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Tap(0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ],
           [
            "program",
            "call",
            "Bruno(4,5,[2,0,3,0,3],[1,2,1,1,0],[10,-1,30,-1,50],3,[3,3,0],[0,1,1],2,[1,3],4,[0,0,1,0])"
           ],
           [
            "grader",
            "call",
            "Answer(4)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(-1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(2)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(-1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(0)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "grader",
            "call",
            "Answer(-1)"
           ],
           [
            "grader",
            "return",
            "(none)"
           ],
           [
            "program",
            "return",
            "(none)"
           ]
          ]
         }
        ]
       },
       {
        "title": "Local sample grader",
        "blocks": [
         {
          "type": "p",
          "text": "The first line is `N M Q K`, followed by $M$ rows of `A[i] B[i] C[i]`, $Q$ rows of `S[j] T[j] Z[j]`, and $K$ rows giving `U[k]`. Here $Z[j]$ is the expected minimum time for the local checker, not a function argument. The local checker runs in one process and prints the bit count or one error code."
         },
         {
          "type": "code",
          "language": "Text",
          "text": "g++ -O2 grader.cpp Anna.cpp Bruno.cpp -o grader"
         },
         {
          "type": "code",
          "language": "Input",
          "text": "4 5 3 2\n2 1 10\n0 2 20\n3 1 30\n0 1 40\n3 0 50\n3 0 50\n3 1 30\n0 1 30\n1\n3"
         },
         {
          "type": "code",
          "language": "Output",
          "text": "Accepted : L = 4"
         }
        ]
       },
       {
        "title": "Grader error codes",
        "blocks": [
         {
          "type": "table",
          "headers": [
           "Code",
           "Condition"
          ],
          "rows": [
           [
            "1",
            "Tap received something other than 0 or 1."
           ],
           [
            "2",
            "More than 1000 calls to Tap."
           ],
           [
            "3",
            "Answer received an invalid word index or separator."
           ],
           [
            "4",
            "A call to Answer followed the Qth separator."
           ],
           [
            "5",
            "Fewer than Q separators."
           ],
           [
            "6",
            "A query was answered with an empty chain."
           ],
           [
            "7",
            "Consecutive words do not join."
           ],
           [
            "8",
            "A chain has the wrong starting or ending character."
           ],
           [
            "9",
            "A chain does not have minimum total time."
           ]
          ]
         }
        ]
       },
       {
        "title": "Source and license",
        "blocks": [
         {
          "type": "p",
          "text": "Japanese Olympiad in Informatics committee, JOI 2013/2014 spring training camp, day 4. Erdene Club translated the Japanese source into Mongolian and English and reformatted the sample as a call trace. Both versions are licensed under CC BY-SA 4.0."
         },
         {
          "type": "links",
          "items": [
           {
            "label": "Official Japanese statement",
            "url": "https://www2.ioi-jp.org/camp/2014/2014-sp-tasks/2014-sp-d4.pdf"
           },
           {
            "label": "Organizer archive",
            "url": "https://www2.ioi-jp.org/camp/2014/2014-sp-tasks/index.html"
           },
           {
            "label": "JOI licensing policy",
            "url": "https://www2.ioi-jp.org/joi/task_license.html"
           },
           {
            "label": "CC BY-SA 4.0",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/"
           },
           {
            "label": "QOJ judge",
            "url": "https://qoj.ac/problem/1407"
           },
           {
            "label": "AtCoder edition",
            "url": "https://atcoder.jp/contests/joisc2014/tasks/joisc2014_l"
           }
          ]
         }
        ]
       }
      ]
     }
    }
   },
   "statementProvenance": {
    "sourceUrl": "https://www2.ioi-jp.org/camp/2014/2014-sp-tasks/2014-sp-d4.pdf",
    "sourceSha256": "8c061ec5dc4fc902dae5dfeb1a1f568f184b16f170ad3b23b0e580e0631f0eb5",
    "rightsBasis": "licensed",
    "rightsReference": "https://www2.ioi-jp.org/joi/task_license.html",
    "license": "CC BY-SA 4.0",
    "attribution": "Japanese Olympiad in Informatics committee, JOI 2013/2014 spring training camp, day 4",
    "reviewedAt": "2026-12-07",
    "checks": {
     "task": true,
     "input": true,
     "output": true,
     "constraints": true,
     "samples": true,
     "translation": true,
     "rights": true
    }
   },
   "sourceId": "JOI14_shiritori",
   "tags": [
    "communication",
    "interactive",
    "graphs",
    "shortest paths",
    "usaco guide"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Very Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "JOI14_shiritori",
   "shiritori",
   "kanji shiritori",
   "JOISC14_shiritori",
   "1407",
   "qoj-1407"
  ],
  "stage": "Olympiad extension",
  "reason": "Зарим үгийг зөвхөн нэг тал мэдэж байгаа үед хязгаартай мэдээлэл дамжуулж, өгсөн ханзуудаар эхэлж төгсөх үгийн хэлхээг олно.",
  "reasonEn": "Communicate under a tight limit to find a word chain between specified kanji when the two sides do not know the same words.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI18_combo",
   "title": "Combo",
   "url": "https://oj.uz/problem/view/IOI18_combo",
   "rating": 2500,
   "sourceId": "IOI18_combo",
   "tags": [
    "usaco guide",
    "interactive",
    "strings"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Easy",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": 711,
  "aliases": [
   "IOI18_combo",
   "combo",
   "ioi18p1"
  ],
  "stage": "Challenge",
  "reason": "Тэмдэгт мөрөөр асуулт тавьж, нууц товчлуурын дарааллыг сэргээнэ.",
  "reasonEn": "Recover a hidden button sequence by submitting strings as queries.",
  "inLesson": true
 },
 {
  "body": {
   "source": "APIO",
   "ref": "APIO16_gap",
   "title": "Gap",
   "url": "https://oj.uz/problem/view/APIO16_gap",
   "rating": 2100,
   "sourceId": "APIO16_gap",
   "tags": [
    "usaco guide",
    "interactive"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": 866,
  "aliases": [
   "APIO16_gap",
   "gap",
   "apio16p3"
  ],
  "stage": "Application",
  "reason": "Интервалын хамгийн бага ба их утгыг асууж, эрэмбэлсэн нууц тоонуудын дараалсан хоёрын хамгийн их зөрүүг олно.",
  "reasonEn": "Query interval minima and maxima to find the largest gap between adjacent hidden numbers in sorted order.",
  "inLesson": true
 },
 {
  "body": {
   "source": "CEOI",
   "ref": "CEOI16_icc",
   "title": "ICC",
   "url": "https://qoj.ac/problem/5531",
   "rating": 2700,
   "sourceId": "CEOI16_icc",
   "tags": [
    "usaco guide",
    "interactive",
    "graphs"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "CEOI16_icc",
   "icc",
   "5531",
   "qoj-5531"
  ],
  "stage": "Challenge",
  "reason": "Хотуудын хоёр олонлогийг сонгон асуулт тавьж, нэмэгдсэн зам бүрийн хоёр үзүүрийг олно.",
  "reasonEn": "Identify the endpoints of each new road by querying pairs of city sets.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI15_towns",
   "title": "Towns",
   "url": "https://oj.uz/problem/view/IOI15_towns",
   "rating": 3200,
   "sourceId": "IOI15_towns",
   "tags": [
    "usaco guide",
    "interactive",
    "trees"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Very Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": 924,
  "aliases": [
   "IOI15_towns",
   "towns",
   "ioi15p6"
  ],
  "stage": "Olympiad extension",
  "reason": "Хотуудын хоорондох зайгаар нууц модон сүлжээний төвийн радиус болон тэнцвэртэй төв байгаа эсэхийг тогтооно.",
  "reasonEn": "Use distances between towns to determine the hub radius and whether any optimal hub is balanced.",
  "inLesson": true
 },
 {
  "body": {
   "source": "APIO",
   "ref": "APIO17_koala",
   "title": "Koala Game",
   "url": "https://oj.uz/problem/view/APIO17_koala",
   "rating": 3000,
   "sourceId": "APIO17_koala",
   "tags": [
    "usaco guide",
    "interactive"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Very Hard",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": 869,
  "aliases": [
   "APIO17_koala",
   "koala",
   "apio17p2"
  ],
  "stage": "Olympiad extension",
  "reason": "Тоглоомын нэг үеийн хариуг ажиглан коалануудын нууц утгуудыг харьцуулж, эрэмбэлнэ.",
  "reasonEn": "Compare and rank the koalas’ hidden values using the outcomes of game rounds.",
  "inLesson": true
 },
 {
  "body": {
   "source": "CEOI",
   "ref": "CEOI14_question_grader",
   "title": "Question",
   "url": "https://oj.uz/problem/view/CEOI14_question_grader",
   "rating": 2300,
   "sourceId": "CEOI14_question_grader",
   "tags": [
    "usaco guide",
    "communication",
    "combinatorics"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "CEOI14_question_grader",
   "CEOI14_question",
   "question"
  ],
  "stage": "Application",
  "reason": "Хоёр талд өөр мэдээлэл байгаа үед ганц тоо дамжуулж, зөв тийм/үгүй хариуг тогтооно. oj.uz-ийн шалгагч анхны тэмцээнийхээс ялгаатай.",
  "reasonEn": "Use one transmitted number to answer a yes-or-no question when the two sides know different information. The oj.uz grader differs from the original contest.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI10_saveit",
   "title": "Saveit!",
   "url": "https://oj.uz/problem/view/IOI10_saveit",
   "rating": 2400,
   "sourceId": "IOI10_saveit",
   "tags": [
    "usaco guide",
    "communication",
    "graphs",
    "shortest paths"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": null,
  "aliases": [
   "IOI10_saveit",
   "saveit",
   "ioi10p8"
  ],
  "stage": "Application",
  "reason": "Хот ба төв бүрийн хоорондох хамгийн цөөн алхмын тоог хязгаартай битээр кодолж дамжуулна.",
  "reasonEn": "Encode all shortest hop counts between cities and hubs using a limited number of bits.",
  "inLesson": true
 },
 {
  "body": {
   "source": "IOI",
   "ref": "IOI12_supper",
   "title": "Last Supper",
   "url": "https://oj.uz/problem/view/IOI12_supper",
   "rating": 2900,
   "sourceId": "IOI12_supper",
   "tags": [
    "usaco guide",
    "communication"
   ],
   "level": "Interactive",
   "priority": false,
   "priorityLevel": "low",
   "hints": [],
   "hintsEn": [],
   "lesson": "",
   "ratingKind": "estimated",
   "ratingEstimatedAt": "2026-12-07",
   "verifiedAt": "2026-12-07",
   "sourceCategory": "USACO Guide: Medium",
   "ratingSource": "https://usaco.guide/adv/interactive"
  },
  "old": 921,
  "aliases": [
   "IOI12_supper",
   "supper",
   "last supper"
  ],
  "stage": "Challenge",
  "reason": "Хязгаартай багтаамжтай хадгалалтаас аль өнгийг гаргахаа шийдэх онлайн програмд ирээдүйн хүсэлтүүдийг мэддэг програм цөөн битээр зөвлөмж дамжуулна.",
  "reasonEn": "A program that knows all future color requests sends a short bit string to an online program that must decide which colors to evict from limited storage.",
  "inLesson": true
 }
]$communication_items$::jsonb;
 x jsonb; b jsonb; next_body jsonb; old public.problem_catalog%rowtype; lesson public.tutorial_catalog%rowtype;
 matches text[]; selected text[]:='{}'; hist bigint[]:='{}'; h bigint;
 n bigint; r int; k text; is_new boolean; before_catalog text; before_history text; before_count bigint; prior_history bigint;
 new_count int:=0; new_history int:=0; next_practice jsonb; unrelated_lessons text; draft_hash text;
begin
 if auth.uid() is not null or not pg_has_role(current_user,(select relowner from pg_class where oid='public.problem_catalog'::regclass),'USAGE') then
  raise exception 'Unimpersonated catalog owner required';
 end if;
 if md5(pg_get_functiondef('public.validate_learning_problem(jsonb)'::regprocedure)) is distinct from '9414531ec68e16ce9a7c5b1a97dab2c5'
 or md5(pg_get_functiondef('public.validate_tutorial_publication(text,jsonb)'::regprocedure)) is distinct from '75ad9bcd99bfdb63a0fb533b5e9468f7'
 or exists(select 1 from pg_trigger where tgrelid in ('public.problem_catalog'::regclass,'public.problem_changes'::regclass) and not tgisinternal)
 or jsonb_array_length(items) not in (26,27)
 or (select count(distinct value#>>'{body,ref}') from jsonb_array_elements(items))<>jsonb_array_length(items)
 then raise exception 'Unexpected catalog validation contract or reviewed payload';end if;
 select * into strict lesson from public.tutorial_catalog where id='interactive-communication' for update;
 if not lesson.published or lesson.revision<>3 or md5(lesson.body::text) is distinct from 'd7d30363a438db536b62bb0c965a5c25'
 or exists(select 1 from public.tutorial_drafts d where d.tutorial_id=lesson.id) then
  raise exception 'Published target tutorial or draft state changed';end if;
 next_practice:=lesson.body#>'{learningRelations,practice}';
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(c) order by c.problem_id)::text,'[]')) into before_count,before_catalog
 from public.problem_catalog c where not exists(select 1 from jsonb_array_elements(items) v where (v->>'old')::int=c.number);
 select count(*),md5(coalesce(jsonb_agg(to_jsonb(c) order by c.change_id)::text,'[]')) into prior_history,before_history from public.problem_changes c;
 select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]')) into unrelated_lessons from public.tutorial_catalog t where id<>lesson.id;
 select md5(coalesce(jsonb_agg(to_jsonb(d) order by tutorial_id,editor_id)::text,'[]')) into draft_hash from public.tutorial_drafts d;

 -- Check canonical identities, archived duplicates and bilingual payloads before changing rows.
 for x in select value from jsonb_array_elements(items) loop
  b:=x->'body';
  select coalesce(array_agg(c.problem_id),'{}') into matches
  from public.problem_catalog c
  where (lower(c.body->>'source')=lower(b->>'source') and
   (lower(c.body->>'title')=lower(b->>'title') or
    exists(select 1 from jsonb_array_elements_text(x->'aliases') a where lower(a) in (lower(c.body->>'ref'),lower(c.body->>'sourceId')))))
   or rtrim(lower(c.body->>'url'),'/')=rtrim(lower(b->>'url'),'/')
   or (b->>'source'='Codeforces' and lower(regexp_replace(c.body->>'url',
        '^https?://(www[.])?codeforces[.]com/(?:contest/([0-9]+)/problem/|problemset/problem/([0-9]+)/)([a-z][a-z0-9]*)/?([?#].*)?$','\2\3/\4','i'))=lower(b->>'ref'));
  if (x->>'old' is null and cardinality(matches)<>0)
   or (x->>'old' is not null and matches is distinct from array['task-'||(x->>'old')])
   or not exists(select 1 from public.problem_sources s where s.name=b->>'source')
  then raise exception 'Catalog identity is no longer safe for %',b->>'ref';end if;
  perform public.validate_learning_problem(b);
 end loop;
 for x in select value from jsonb_array_elements(items) loop
  b:=x->'body'; is_new:=x->>'old' is null; r:=(b->>'rating')::integer; h:=null;
  if is_new then
   n:=nextval('public.problem_number_seq'); k:='task-'||n;
   next_body:=b||jsonb_build_object('id',k,'number',n,'pack',case when r<=1100 then 'foundation' when r<=1500 then 'core' when r<=1800 then 'challenge' when r<=2100 then 'stretch' else 'advanced' end);
   perform public.validate_learning_problem(next_body);
   insert into public.problem_catalog(problem_id,number,body,revision,archived) values(k,n,next_body,1,false);
   insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body) values(k,null,'create',null,next_body) returning change_id into h;
   new_count:=new_count+1;
  else
   n:=(x->>'old')::bigint; k:='task-'||n;
   select * into strict old from public.problem_catalog where problem_id=k and not archived;
   if old.body#>>'{statement,translations,en,title}' is null then raise exception 'Previously bilingual existing task changed: %', k; end if;
   next_body:=jsonb_set(old.body,'{tags}',(select jsonb_agg(tag order by pos) from
    (select tag,min(pos) pos from jsonb_array_elements_text((old.body->'tags')||(b->'tags')) with ordinality t(tag,pos) group by tag) u));
   if next_body is distinct from old.body then
    perform public.validate_learning_problem(next_body);
    update public.problem_catalog set body=next_body,revision=old.revision+1,updated_at=now() where problem_id=k and revision=old.revision;
    if not found then raise exception 'Concurrent update %',k; end if;
    insert into public.problem_changes(problem_id,actor_id,action,previous_body,next_body) values(k,null,'edit',old.body,next_body) returning change_id into h;
   end if;
  end if;
  selected:=array_append(selected,k);
  if h is not null then hist:=array_append(hist,h); new_history:=new_history+1;end if;
  if (x->>'inLesson')::boolean and not exists(select 1 from jsonb_array_elements(next_practice) p where p->>'key' in (n::text,lower(b->>'source')||'|'||lower(b->>'ref'))) then
   next_practice:=next_practice||jsonb_build_array(jsonb_build_object('key',n::text,'stage',x->>'stage','priority',false,'reason',x->>'reason','reasonEn',x->>'reasonEn'));
  end if;
 end loop;
 next_body:=jsonb_set(lesson.body,'{learningRelations,practice}',next_practice);
 perform public.validate_tutorial_publication(lesson.id,next_body);
 update public.tutorial_catalog set body=next_body,revision=lesson.revision+1,updated_at=now() where id=lesson.id and revision=lesson.revision and published;
 if not found then raise exception 'Concurrent lesson update';end if;
 insert into public.tutorial_changes(tutorial_id,actor_id,revision,previous_body,new_body) values(lesson.id,null,lesson.revision+1,lesson.body,next_body);
 if cardinality(selected)<>jsonb_array_length(items) or new_count<>jsonb_array_length(items)-5
 or (select count(*) from public.problem_catalog)<>before_count+5+new_count
 or (select md5(coalesce(jsonb_agg(to_jsonb(c) order by c.problem_id)::text,'[]')) from public.problem_catalog c where c.problem_id<>all(selected)) is distinct from before_catalog
 or (select md5(coalesce(jsonb_agg(to_jsonb(c) order by c.change_id)::text,'[]')) from public.problem_changes c where c.change_id<>all(hist)) is distinct from before_history
 or (select count(*) from public.problem_changes)<>prior_history+new_history
 or (select md5(coalesce(jsonb_agg(to_jsonb(t) order by id)::text,'[]')) from public.tutorial_catalog t where id<>lesson.id) is distinct from unrelated_lessons
 or (select md5(coalesce(jsonb_agg(to_jsonb(d) order by tutorial_id,editor_id)::text,'[]')) from public.tutorial_drafts d) is distinct from draft_hash
 then raise exception 'Unrelated catalog, history, lesson or draft data changed'; end if;
end
$publish$;
commit;
