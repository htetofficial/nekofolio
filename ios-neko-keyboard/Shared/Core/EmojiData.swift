import Foundation

struct EmojiCategoryTab {
    let icon: String
    let title: String
    let keywords: String
    let items: [String]
}

enum NekoEmojiCatalog {
    static let tabs: [EmojiCategoryTab] = [
        EmojiCategoryTab(
            icon: "😊",
            title: "Smileys",
            keywords: "smile happy laugh love cute cry face ပြုံး ပျော် ရယ် ချစ် ငို",
            items: [
                "😀", "😃", "😄", "😁", "😆", "🥹", "😅", "😂", "🤣", "😊",
                "😇", "🙂", "😉", "😌", "😍", "🥰", "😘", "😋", "😜", "🤗",
                "🤭", "🤔", "🫡", "😴", "🥳", "😎", "🥺", "😢", "😭", "🙏"
            ]
        ),
        EmojiCategoryTab(
            icon: "💖",
            title: "Hearts",
            keywords: "heart love hand ok thanks pray အသည်း ချစ် ကျေးဇူး မေတ္တာ",
            items: [
                "❤️", "🩷", "🧡", "💛", "💚", "🩵", "💜", "🤍", "💖", "💗",
                "💓", "💕", "🫶", "💌", "👍", "👏", "🙌", "🤝", "✌️", "🤟",
                "✍️", "💪", "✨", "🌟", "🌸", "🪷", "🎀", "🦋", "🐱", "🐾"
            ]
        ),
        EmojiCategoryTab(
            icon: "💼",
            title: "Office",
            keywords: "office work book mail check arrow file laptop ရုံး စာအုပ် အလုပ်",
            items: [
                "💻", "⌨️", "📱", "📚", "📖", "📝", "✏️", "📋", "📌", "🔍",
                "📧", "📦", "📅", "⏰", "💰", "💵", "✅", "✔️", "❌", "⚠️",
                "📌", "🔗", "✂️", "🔒", "🔑", "💡", "📄", "📊", "🇲🇲", "☸️"
            ]
        ),
        EmojiCategoryTab(
            icon: "🐱",
            title: "Kaomoji",
            keywords: "kaomoji neko cat cute ကြောင် ချစ်စရာ",
            items: [
                "(=^･ω･^=)", "ฅ^•ﻌ•^ฅ", "(｡•̀ᴗ-)✧", "(づ｡◕‿‿◕｡)づ", "(✿◠‿◠)",
                "(*ฅ́˘ฅ̀*)♡", "( ˘ ³˘)♥", "(´,,•ω•,,)♡", "(*≧ω≦*)", "(っ´▽`)っ",
                "(•̀ᴗ•́)و ̑̑", "¯\\_(ツ)_/¯", "♡₊˚ 🦢・₊✧", "── ♡ ──"
            ]
        ),
        EmojiCategoryTab(
            icon: "💌",
            title: "Chat MY",
            keywords: "myanmar chat greeting thank love မင်္ဂလာပါ ကျေးဇူး ချစ်",
            items: [
                "မင်္ဂလာပါ 🌸", "နေကောင်းလား 😊", "ဟုတ်ကဲ့ရှင့် 🎀", "ဟုတ်ကဲ့ခင်ဗျ 🙏",
                "ကျေးဇူးအများကြီးတင်ပါတယ် 💖", "ခဏလေးနော် 🐾", "ရပါတယ်ရှင့် 🫧",
                "Good morning ☀️", "Good night 🌙✨", "Thank you 💖"
            ]
        )
    ]

    static func search(_ query: String) -> [String] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if q.isEmpty { return tabs.flatMap(\.items) }
        var out: [String] = []
        for t in tabs {
            let match = t.title.lowercased().contains(q) || t.keywords.lowercased().contains(q)
            for item in t.items where match || item.lowercased().contains(q) {
                out.append(item)
            }
        }
        return out
    }
}
