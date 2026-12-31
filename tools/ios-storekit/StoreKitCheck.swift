import StoreKit
import SwiftUI

#if !DEBUG
#error("StoreKitCheck is a debug-only test tool.")
#endif

private let plans = [
    ("uniterz_pro_weekly", "週額"),
    ("uniterz_pro_monthly", "月額"),
    ("uniterz_pro_season", "シーズンパス")
]

#if APPLE_SANDBOX
private let expected: AppStore.Environment = .sandbox
private let appID = "com.uniterz.app"
private let label = "Apple Sandbox"
#else
private let expected: AppStore.Environment = .xcode
private let appID = "com.uniterz.storekitcheck"
private let label = "Xcode ローカル"
#endif

@MainActor
final class Store: ObservableObject {
    @Published var products: [Product] = []
    @Published var owned = Set<String>()
    @Published var message = "環境を確認しています"
    @Published var selected: Product?
    @Published var busy = false
    @Published var ready = false

    private func checkEnvironment() async throws {
        guard Bundle.main.bundleIdentifier == appID,
              case .verified(let app) = try await AppTransaction.shared,
              app.bundleID == appID, app.environment == expected else {
            throw CheckError.wrongEnvironment
        }
    }

    enum CheckError: LocalizedError {
        case wrongEnvironment, invalidTransaction
        var errorDescription: String? {
            switch self {
            case .wrongEnvironment: return "検証環境が一致しないため購入を停止しました。"
            case .invalidTransaction: return "取引の署名、商品、または環境を確認できません。"
            }
        }
    }

    private func valid(_ transaction: StoreKit.Transaction) -> Bool {
        transaction.environment == expected && transaction.appBundleID == appID &&
            plans.contains { $0.0 == transaction.productID }
    }

    private func refresh() async throws {
        var ids = Set<String>()
        for await item in StoreKit.Transaction.currentEntitlements {
            guard case .verified(let tx) = item else { throw CheckError.invalidTransaction }
            guard valid(tx), tx.revocationDate == nil, !tx.isUpgraded,
                  tx.expirationDate.map({ $0 > Date() }) ?? true else { continue }
            ids.insert(tx.productID)
        }
        owned = ids
    }

    private func run(_ action: () async throws -> Void) async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        do {
            try await checkEnvironment()
            ready = true
            try await action()
        } catch {
            ready = false
            owned.removeAll()
            message = "確認を中断しました。\n" + error.localizedDescription
        }
    }

    func load() async {
        await run {
            products = try await Product.products(for: plans.map { $0.0 })
            try await refresh()
            message = "商品を \(products.count) / \(plans.count) 件取得しました。"
        }
    }

    func buy(_ product: Product) async {
        guard ready, products.contains(where: { $0.id == product.id }) else { return }
        await run {
            switch try await product.purchase() {
            case .success(.verified(let tx)):
                guard valid(tx), tx.productID == product.id else { throw CheckError.invalidTransaction }
                try await refresh()
                await tx.finish()
                message = owned.contains(tx.productID) ? "テスト購入を確認しました。" : "現在有効な取引がありません。"
            case .success(.unverified): throw CheckError.invalidTransaction
            case .pending: message = "承認待ちです。"
            case .userCancelled: message = "購入をキャンセルしました。"
            @unknown default: message = "購入結果を再確認してください。"
            }
        }
    }

    func restore() async {
        guard ready else { return }
        await run {
            try await AppStore.sync()
            try await refresh()
            message = owned.isEmpty ? "復元対象はありません。" : "復元後に \(owned.count) 件の取引を確認しました。"
        }
    }

    func observe() async {
        for await result in StoreKit.Transaction.updates {
            guard case .verified(let tx) = result, valid(tx) else { continue }
            do {
                try await checkEnvironment()
                try await refresh()
                await tx.finish()
            } catch {
                ready = false
                owned.removeAll()
                message = error.localizedDescription
            }
        }
    }
}

@main
struct StoreKitCheck: App {
    @StateObject private var store = Store()
    private func productRow(_ plan: (String, String)) -> some View {
        let product = store.products.first { $0.id == plan.0 }
        let active = store.owned.contains(plan.0)
        let price: String = active ? "取得済み" : (product?.displayPrice ?? "未取得")
        return Button {
            store.selected = product
        } label: {
            HStack {
                Text(plan.1).foregroundStyle(.primary)
                Spacer()
                Text(price)
            }
        }.disabled(!store.ready || active || product == nil)
    }

    var body: some Scene {
        WindowGroup {
            NavigationStack {
                List {
                    Section {
                        Label(label, systemImage: store.ready ? "checkmark.shield.fill" : "shield")
                            .foregroundStyle(store.ready ? Color.teal : Color.secondary)
                        Text(store.message).font(.callout)
                        if store.busy { ProgressView() }
                    } footer: {
                        Text("Appleの取引のみ確認します。Uniterzの会員情報は変更しません。")
                    }
                    Section("Pro 商品") {
                        ForEach(plans.indices, id: \.self) { index in
                            productRow(plans[index])
                        }
                    }
                    Section {
                        Button("購入を復元") { Task { await store.restore() } }.disabled(!store.ready)
                        Button("再読み込み") { Task { await store.load() } }
                    } footer: {
                        Text("シーズンパスは購入履歴を表示します。アプリ側の有効期限は判定しません。")
                    }
                }
                .disabled(store.busy)
                .navigationTitle("UNITERZ 課金テスト")
                .confirmationDialog("テスト購入を開始しますか？", isPresented: Binding(
                    get: { store.selected != nil }, set: { if !$0 { store.selected = nil } }
                ), titleVisibility: .visible, presenting: store.selected) { product in
                    Button("テスト購入") { Task { await store.buy(product) } }
                    Button("キャンセル", role: .cancel) {}
                } message: { product in
                    Text("\(label) ・ \(product.displayName) ・ \(product.displayPrice)")
                }
                .task { await store.load() }
                .task { await store.observe() }
            }
        }
    }
}
