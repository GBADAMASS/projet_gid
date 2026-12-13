"""Pagination commune à toutes les listes : ?page=1&size=50 → {items, total, page, size, pages}."""
from typing import Annotated, Generic, TypeVar

from fastapi import Query
from pydantic import BaseModel
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")


class PageParams(BaseModel):
    page: int = 1
    size: int = 50


def page_params(page: Annotated[int, Query(ge=1)] = 1,
                size: Annotated[int, Query(ge=1, le=500)] = 50) -> PageParams:
    return PageParams(page=page, size=size)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    size: int
    pages: int


async def paginate(session: AsyncSession, stmt: Select, params: PageParams) -> tuple[list, int]:
    total = (await session.execute(select(func.count()).select_from(stmt.order_by(None).subquery()))).scalar_one()
    rows = (await session.execute(stmt.limit(params.size).offset((params.page - 1) * params.size))).scalars().all()
    return list(rows), total


def page_of(items: list[T], total: int, params: PageParams) -> dict:
    return {"items": items, "total": total, "page": params.page, "size": params.size,
            "pages": max(1, -(-total // params.size))}
