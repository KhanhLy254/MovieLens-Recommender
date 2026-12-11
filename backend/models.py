import torch
import torch.nn as nn


class BPRMF(nn.Module):
    """Matrix Factorization trained with BPR loss."""

    def __init__(self, n_users: int, n_items: int, embedding_dim: int) -> None:
        super().__init__()
        self.n_users = n_users
        self.n_items = n_items
        self.embedding_dim = embedding_dim
        self.user_embedding = nn.Embedding(n_users, embedding_dim)
        self.item_embedding = nn.Embedding(n_items, embedding_dim)

    def get_embeddings(self) -> tuple[torch.Tensor, torch.Tensor]:
        return self.user_embedding.weight, self.item_embedding.weight

    def predict_user_scores(self, user_idx: int) -> torch.Tensor:
        u_emb = self.user_embedding.weight[user_idx]
        return torch.matmul(self.item_embedding.weight, u_emb)


class LightGCN(nn.Module):
    """LightGCN model matching the pretrained checkpoint architecture."""

    def __init__(
        self,
        n_users: int,
        n_items: int,
        embedding_dim: int,
        n_layers: int,
        norm_adj: torch.Tensor,
    ) -> None:
        super().__init__()
        self.n_users = n_users
        self.n_items = n_items
        self.embedding_dim = embedding_dim
        self.n_layers = n_layers
        self.register_buffer("norm_adj", norm_adj, persistent=False)
        self.embedding = nn.Embedding(n_users + n_items, embedding_dim)

    def propagate(self) -> tuple[torch.Tensor, torch.Tensor]:
        """Propagate initial embeddings through L graph convolution layers and average."""
        x = self.embedding.weight
        embs = [x]
        for _ in range(self.n_layers):
            x = torch.sparse.mm(self.norm_adj, x)
            embs.append(x)
        final_emb = torch.stack(embs, dim=0).mean(dim=0)
        user_emb = final_emb[: self.n_users]
        item_emb = final_emb[self.n_users :]
        return user_emb, item_emb
